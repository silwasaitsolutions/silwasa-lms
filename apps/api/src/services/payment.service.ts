import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import type {
  AdminPaymentGatewayConfigSummary,
  CouponSummary,
  CouponValidationResult,
  OrderSummary,
  PaymentGatewayProviderKind,
  PaymentInitiationResponse,
  PublicPaymentGatewaySummary,
} from '@lms/shared';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { paymentRepository } from '../repositories/payment.repository.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import { auditService } from './audit.service.js';
import { emailDispatchService } from './emailDispatch.service.js';
import { getPaymentGatewayAdapter, listAllGatewayAdapters } from './payments/gatewayRegistry.js';
import type { GatewayCredentials } from './payments/paymentGateway.interface.js';

type AuditCtx = {
  userId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function getEnvFallbackCredentials(provider: PaymentGatewayProviderKind): GatewayCredentials {
  switch (provider) {
    case 'RAZORPAY':
      return {
        keyId: process.env.RAZORPAY_KEY_ID || '',
        keySecret: process.env.RAZORPAY_KEY_SECRET || '',
        webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
      };
    case 'PHONEPE':
      return {
        merchantId: process.env.PHONEPE_MERCHANT_ID || '',
        saltKey: process.env.PHONEPE_SALT_KEY || '',
        saltIndex: process.env.PHONEPE_SALT_INDEX || '1',
        clientId: process.env.PHONEPE_CLIENT_ID || '',
        clientSecret: process.env.PHONEPE_CLIENT_SECRET || '',
      };
    case 'CASHFREE':
      return {
        appId: process.env.CASHFREE_APP_ID || '',
        secretKey: process.env.CASHFREE_SECRET_KEY || '',
        webhookSecret: process.env.CASHFREE_WEBHOOK_SECRET || '',
      };
    case 'PAYU':
      return {
        merchantKey: process.env.PAYU_MERCHANT_KEY || '',
        merchantSalt: process.env.PAYU_MERCHANT_SALT || '',
      };
  }
}

function parseEncryptedCredentials(rawEncrypted: string | null | undefined): GatewayCredentials {
  if (!rawEncrypted) return {};
  try {
    const decrypted = decryptSecret(rawEncrypted);
    const parsed = JSON.parse(decrypted) as Record<string, unknown>;
    const clean: GatewayCredentials = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function serializeCoupon(c: {
  id: string;
  code: string;
  discountType: string;
  discountValue: Prisma.Decimal;
  minOrderAmount: Prisma.Decimal | null;
  maxDiscountAmount: Prisma.Decimal | null;
  usageLimit: number | null;
  perStudentLimit: number;
  usedCount: number;
  applicableScope: string;
  applicableProductIds: Prisma.JsonValue | null;
  startsAt: Date | null;
  expiresAt: Date | null;
  isActive: boolean;
  createdAt: Date;
}): CouponSummary {
  const productIds = Array.isArray(c.applicableProductIds)
    ? c.applicableProductIds.filter((item): item is string => typeof item === 'string')
    : [];

  return {
    id: c.id,
    code: c.code,
    discountType: c.discountType as CouponSummary['discountType'],
    discountValue: Number(c.discountValue),
    minOrderAmount: c.minOrderAmount !== null ? Number(c.minOrderAmount) : null,
    maxDiscountAmount: c.maxDiscountAmount !== null ? Number(c.maxDiscountAmount) : null,
    usageLimit: c.usageLimit,
    perStudentLimit: c.perStudentLimit,
    usedCount: c.usedCount,
    applicableScope: c.applicableScope,
    applicableProductIds: productIds,
    startsAt: c.startsAt ? c.startsAt.toISOString() : null,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    isActive: c.isActive,
    createdAt: c.createdAt.toISOString(),
  };
}

function serializeOrder(order: {
  id: string;
  orderNumber: string;
  userId: string;
  subtotalAmount: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  currency: string;
  status: string;
  paidAt: Date | null;
  createdAt: Date;
  coupon?: { code: string } | null;
  user?: { fullName: string; email: string } | null;
  items: Array<{
    id: string;
    productType: string;
    productId: string;
    title: string;
    unitPrice: Prisma.Decimal;
    taxAmount: Prisma.Decimal;
    totalPrice: Prisma.Decimal;
  }>;
  payments: Array<{
    id: string;
    orderId: string;
    provider: string;
    gatewayOrderId: string | null;
    gatewayTransactionId: string | null;
    amount: Prisma.Decimal;
    currency: string;
    status: string;
    verifiedAt: Date | null;
    createdAt: Date;
    refunds: Array<{
      id: string;
      paymentId: string;
      amount: Prisma.Decimal;
      reason: string | null;
      gatewayRefundId: string | null;
      status: string;
      processedAt: Date | null;
      createdAt: Date;
    }>;
  }>;
}): OrderSummary {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    ...(order.user
      ? { studentName: order.user.fullName, studentEmail: order.user.email }
      : {}),
    couponCode: order.coupon?.code ?? null,
    subtotalAmount: Number(order.subtotalAmount),
    discountAmount: Number(order.discountAmount),
    taxAmount: Number(order.taxAmount),
    totalAmount: Number(order.totalAmount),
    currency: order.currency,
    status: order.status as OrderSummary['status'],
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      productType: item.productType as OrderSummary['items'][number]['productType'],
      productId: item.productId,
      title: item.title,
      unitPrice: Number(item.unitPrice),
      taxAmount: Number(item.taxAmount),
      totalPrice: Number(item.totalPrice),
    })),
    payments: order.payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      provider: p.provider as OrderSummary['payments'][number]['provider'],
      gatewayOrderId: p.gatewayOrderId,
      gatewayTransactionId: p.gatewayTransactionId,
      amount: Number(p.amount),
      currency: p.currency,
      status: p.status as OrderSummary['payments'][number]['status'],
      verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
      refunds: p.refunds.map((r) => ({
        id: r.id,
        paymentId: r.paymentId,
        amount: Number(r.amount),
        reason: r.reason,
        gatewayRefundId: r.gatewayRefundId,
        status: r.status as OrderSummary['payments'][number]['refunds'][number]['status'],
        processedAt: r.processedAt ? r.processedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    })),
  };
}

export class PaymentService {
  private async resolveGatewayContext(
    provider: PaymentGatewayProviderKind,
    requireEnabled: boolean,
  ): Promise<{ credentials: GatewayCredentials; isLiveMode: boolean }> {
    const config = await paymentRepository.findGatewayConfig(provider);
    if (requireEnabled && (!config || !config.isEnabled)) {
      throw new AppError(
        `Payment gateway ${provider} is not enabled.`,
        400,
        'GATEWAY_DISABLED',
      );
    }

    const dbCreds = parseEncryptedCredentials(config?.encryptedCredentials);
    const envCreds = getEnvFallbackCredentials(provider);
    const merged: GatewayCredentials = { ...envCreds };
    for (const [k, v] of Object.entries(dbCreds)) {
      if (v) {
        merged[k] = v;
      }
    }

    return {
      credentials: merged,
      isLiveMode: config?.isLiveMode ?? false,
    };
  }

  async listPublicGateways(): Promise<PublicPaymentGatewaySummary[]> {
    const enabled = await paymentRepository.listEnabledGatewayConfigs();
    return enabled.map((g) => ({
      provider: g.provider as PaymentGatewayProviderKind,
      isLiveMode: g.isLiveMode,
      displayOrder: g.displayOrder,
    }));
  }

  async listAdminGatewayConfigs(): Promise<AdminPaymentGatewayConfigSummary[]> {
    const dbRows = await paymentRepository.listGatewayConfigs();
    const rowMap = new Map(dbRows.map((row) => [row.provider, row]));

    return listAllGatewayAdapters().map((adapter) => {
      const row = rowMap.get(adapter.provider);
      const dbCreds = parseEncryptedCredentials(row?.encryptedCredentials);
      const envCreds = getEnvFallbackCredentials(adapter.provider);

      const credentialsPreview: Record<string, string | boolean> = {};
      for (const field of adapter.credentialFields) {
        const val = dbCreds[field.key] || envCreds[field.key] || '';
        if (field.secret) {
          credentialsPreview[field.key] = Boolean(val);
        } else {
          credentialsPreview[field.key] = val;
        }
      }

      return {
        provider: adapter.provider,
        isEnabled: row?.isEnabled ?? false,
        isLiveMode: row?.isLiveMode ?? false,
        displayOrder: row?.displayOrder ?? 0,
        updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
        credentialsPreview,
      };
    });
  }

  async updateGatewayConfig(
    provider: PaymentGatewayProviderKind,
    input: {
      isEnabled: boolean;
      isLiveMode: boolean;
      displayOrder: number;
      credentials: Record<string, string>;
    },
    ctx: AuditCtx,
  ): Promise<AdminPaymentGatewayConfigSummary> {
    const adapter = getPaymentGatewayAdapter(provider);
    const existing = await paymentRepository.findGatewayConfig(provider);
    const existingCreds = parseEncryptedCredentials(existing?.encryptedCredentials);
    const envCreds = getEnvFallbackCredentials(provider);
    const merged: GatewayCredentials = { ...existingCreds };

    for (const field of adapter.credentialFields) {
      if (Object.prototype.hasOwnProperty.call(input.credentials, field.key)) {
        const rawVal = (input.credentials[field.key] ?? '').trim();
        if (field.secret) {
          if (rawVal.length > 0 && rawVal !== '********') {
            merged[field.key] = rawVal;
          }
        } else {
          merged[field.key] = rawVal;
        }
      }
    }

    if (input.isEnabled) {
      const missingFields = adapter.credentialFields
        .filter((f) => f.required && !(merged[f.key] || envCreds[f.key]))
        .map((f) => f.label);

      if (missingFields.length > 0) {
        throw new AppError(
          `Cannot enable ${provider}: missing required credentials (${missingFields.join(', ')}).`,
          400,
          'MISSING_GATEWAY_CREDENTIALS',
        );
      }
    }

    const encrypted = encryptSecret(JSON.stringify(merged));
    await paymentRepository.upsertGatewayConfig(provider, {
      isEnabled: input.isEnabled,
      isLiveMode: input.isLiveMode,
      displayOrder: input.displayOrder,
      encryptedCredentials: encrypted,
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'PAYMENT_GATEWAY_UPDATED',
      entityType: 'PaymentGatewayConfig',
      entityId: provider,
      metadata: {
        isEnabled: input.isEnabled,
        isLiveMode: input.isLiveMode,
        displayOrder: input.displayOrder,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    const all = await this.listAdminGatewayConfigs();
    const updated = all.find((item) => item.provider === provider);
    if (!updated) {
      throw new AppError('Gateway configuration not found after update.', 500, 'INTERNAL_ERROR');
    }
    return updated;
  }

  async listCoupons(params: { page: number; pageSize: number; search?: string }) {
    const { items, total } = await paymentRepository.listCoupons(params);
    return {
      items: items.map(serializeCoupon),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  async createCoupon(
    input: {
      code: string;
      discountType: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      minOrderAmount?: number | null;
      maxDiscountAmount?: number | null;
      usageLimit?: number | null;
      perStudentLimit: number;
      applicableScope: string;
      applicableProductIds: string[];
      startsAt?: string | null;
      expiresAt?: string | null;
      isActive: boolean;
    },
    ctx: AuditCtx,
  ): Promise<CouponSummary> {
    if (input.discountType === 'PERCENTAGE' && input.discountValue > 100) {
      throw new AppError('Percentage discount cannot exceed 100%.', 400, 'INVALID_COUPON');
    }

    const existing = await paymentRepository.findCouponByCode(input.code);
    if (existing) {
      throw new AppError(`Coupon code "${input.code}" already exists.`, 409, 'COUPON_EXISTS');
    }

    const created = await paymentRepository.createCoupon({
      code: input.code.toUpperCase(),
      discountType: input.discountType,
      discountValue: new Prisma.Decimal(input.discountValue.toFixed(2)),
      minOrderAmount:
        input.minOrderAmount !== null && input.minOrderAmount !== undefined
          ? new Prisma.Decimal(input.minOrderAmount.toFixed(2))
          : null,
      maxDiscountAmount:
        input.maxDiscountAmount !== null && input.maxDiscountAmount !== undefined
          ? new Prisma.Decimal(input.maxDiscountAmount.toFixed(2))
          : null,
      usageLimit: input.usageLimit ?? null,
      perStudentLimit: input.perStudentLimit,
      applicableScope: input.applicableScope,
      applicableProductIds: input.applicableProductIds,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      isActive: input.isActive,
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'COUPON_CREATED',
      entityType: 'Coupon',
      entityId: created.id,
      metadata: { code: created.code, discountType: created.discountType },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeCoupon(created);
  }

  async updateCoupon(
    couponId: string,
    input: Partial<{
      code: string;
      discountType: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      minOrderAmount: number | null;
      maxDiscountAmount: number | null;
      usageLimit: number | null;
      perStudentLimit: number;
      applicableScope: string;
      applicableProductIds: string[];
      startsAt: string | null;
      expiresAt: string | null;
      isActive: boolean;
    }>,
    ctx: AuditCtx,
  ): Promise<CouponSummary> {
    const existing = await paymentRepository.findCouponById(couponId);
    if (!existing) {
      throw new AppError('Coupon not found.', 404, 'COUPON_NOT_FOUND');
    }

    const nextType = input.discountType ?? existing.discountType;
    const nextValue = input.discountValue ?? Number(existing.discountValue);
    if (nextType === 'PERCENTAGE' && nextValue > 100) {
      throw new AppError('Percentage discount cannot exceed 100%.', 400, 'INVALID_COUPON');
    }

    const updated = await paymentRepository.updateCoupon(couponId, {
      ...(input.code !== undefined ? { code: input.code.toUpperCase() } : {}),
      ...(input.discountType !== undefined ? { discountType: input.discountType } : {}),
      ...(input.discountValue !== undefined
        ? { discountValue: new Prisma.Decimal(input.discountValue.toFixed(2)) }
        : {}),
      ...(input.minOrderAmount !== undefined
        ? {
            minOrderAmount:
              input.minOrderAmount !== null
                ? new Prisma.Decimal(input.minOrderAmount.toFixed(2))
                : null,
          }
        : {}),
      ...(input.maxDiscountAmount !== undefined
        ? {
            maxDiscountAmount:
              input.maxDiscountAmount !== null
                ? new Prisma.Decimal(input.maxDiscountAmount.toFixed(2))
                : null,
          }
        : {}),
      ...(input.usageLimit !== undefined ? { usageLimit: input.usageLimit } : {}),
      ...(input.perStudentLimit !== undefined ? { perStudentLimit: input.perStudentLimit } : {}),
      ...(input.applicableScope !== undefined ? { applicableScope: input.applicableScope } : {}),
      ...(input.applicableProductIds !== undefined
        ? { applicableProductIds: input.applicableProductIds }
        : {}),
      ...(input.startsAt !== undefined
        ? { startsAt: input.startsAt ? new Date(input.startsAt) : null }
        : {}),
      ...(input.expiresAt !== undefined
        ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'COUPON_UPDATED',
      entityType: 'Coupon',
      entityId: updated.id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeCoupon(updated);
  }

  async deleteCoupon(couponId: string, ctx: AuditCtx): Promise<void> {
    const existing = await paymentRepository.findCouponById(couponId);
    if (!existing) {
      throw new AppError('Coupon not found.', 404, 'COUPON_NOT_FOUND');
    }
    await paymentRepository.deleteCoupon(couponId);
    await auditService.log({
      userId: ctx.userId,
      action: 'COUPON_DELETED',
      entityType: 'Coupon',
      entityId: couponId,
      metadata: { code: existing.code },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });
  }

  private async resolveProductPricing(
    userId: string,
    productType: 'COURSE' | 'TEST_SERIES',
    productId: string,
  ) {
    if (productType === 'COURSE') {
      const course = await paymentRepository.findCourseForCheckout(productId);
      if (!course || course.status !== 'PUBLISHED') {
        throw new AppError('Course is not available for purchase.', 404, 'PRODUCT_NOT_FOUND');
      }
      if (course.pricingType !== 'PAID') {
        throw new AppError(
          'Free courses can be enrolled directly without payment.',
          400,
          'PRODUCT_IS_FREE',
        );
      }
      const existingEnrollment = await paymentRepository.findActiveCourseEnrollment(
        userId,
        course.id,
      );
      if (
        existingEnrollment &&
        existingEnrollment.status === 'ACTIVE' &&
        (!existingEnrollment.expiresAt || existingEnrollment.expiresAt > new Date())
      ) {
        throw new AppError('You are already enrolled in this course.', 409, 'ALREADY_ENROLLED');
      }

      const regular = Number(course.regularPrice);
      const sale = course.salePrice !== null ? Number(course.salePrice) : null;
      const unitPrice = sale !== null && sale > 0 && sale < regular ? sale : regular;

      return {
        id: course.id,
        title: course.title,
        categoryId: course.categoryId,
        unitPrice: round2(unitPrice),
        taxPercentage: Number(course.taxPercentage || 0),
        currency: course.currency || 'INR',
      };
    }

    const ts = await paymentRepository.findTestSeriesForCheckout(productId);
    if (!ts || ts.status !== 'PUBLISHED') {
      throw new AppError('Test series is not available for purchase.', 404, 'PRODUCT_NOT_FOUND');
    }
    if (ts.pricingType !== 'PAID') {
      throw new AppError(
        'Free test series can be enrolled directly without payment.',
        400,
        'PRODUCT_IS_FREE',
      );
    }
    const existingEnrollment = await paymentRepository.findActiveTestSeriesEnrollment(
      userId,
      ts.id,
    );
    if (
      existingEnrollment &&
      existingEnrollment.status === 'ACTIVE' &&
      (!existingEnrollment.expiresAt || existingEnrollment.expiresAt > new Date())
    ) {
      throw new AppError('You are already enrolled in this test series.', 409, 'ALREADY_ENROLLED');
    }

    const regular = Number(ts.regularPrice);
    const sale = ts.salePrice !== null ? Number(ts.salePrice) : null;
    const unitPrice = sale !== null && sale > 0 && sale < regular ? sale : regular;

    return {
      id: ts.id,
      title: ts.title,
      categoryId: ts.categoryId,
      unitPrice: round2(unitPrice),
      taxPercentage: 0,
      currency: ts.currency || 'INR',
    };
  }

  private async evaluateCoupon(
    userId: string,
    code: string,
    productType: 'COURSE' | 'TEST_SERIES',
    product: {
      id: string;
      categoryId: string | null;
      unitPrice: number;
      taxPercentage: number;
      currency: string;
    },
  ): Promise<CouponValidationResult> {
    const coupon = await paymentRepository.findCouponByCode(code);
    if (!coupon || !coupon.isActive) {
      throw new AppError('Invalid or inactive coupon code.', 400, 'INVALID_COUPON');
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) {
      throw new AppError('This coupon is not active yet.', 400, 'COUPON_NOT_STARTED');
    }
    if (coupon.expiresAt && coupon.expiresAt < now) {
      throw new AppError('This coupon has expired.', 400, 'COUPON_EXPIRED');
    }
    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('Coupon usage limit has been reached.', 400, 'COUPON_EXHAUSTED');
    }

    const studentUsedCount = await paymentRepository.countStudentCouponUsage(coupon.id, userId);
    if (studentUsedCount >= coupon.perStudentLimit) {
      throw new AppError(
        'You have already reached the usage limit for this coupon.',
        400,
        'COUPON_STUDENT_LIMIT',
      );
    }

    if (coupon.minOrderAmount !== null && product.unitPrice < Number(coupon.minOrderAmount)) {
      throw new AppError(
        `Minimum order amount for this coupon is ${Number(coupon.minOrderAmount).toFixed(2)}.`,
        400,
        'COUPON_MIN_ORDER',
      );
    }

    const allowedIds = Array.isArray(coupon.applicableProductIds)
      ? coupon.applicableProductIds.filter((id): id is string => typeof id === 'string')
      : [];

    if (coupon.applicableScope === 'COURSE') {
      if (
        productType !== 'COURSE' ||
        (allowedIds.length > 0 && !allowedIds.includes(product.id))
      ) {
        throw new AppError('This coupon is not applicable to this course.', 400, 'COUPON_SCOPE');
      }
    } else if (coupon.applicableScope === 'TEST_SERIES') {
      if (
        productType !== 'TEST_SERIES' ||
        (allowedIds.length > 0 && !allowedIds.includes(product.id))
      ) {
        throw new AppError(
          'This coupon is not applicable to this test series.',
          400,
          'COUPON_SCOPE',
        );
      }
    } else if (coupon.applicableScope === 'CATEGORY') {
      if (!product.categoryId || !allowedIds.includes(product.categoryId)) {
        throw new AppError(
          'This coupon is not applicable to this category.',
          400,
          'COUPON_SCOPE',
        );
      }
    }

    let discount =
      coupon.discountType === 'PERCENTAGE'
        ? round2(product.unitPrice * (Number(coupon.discountValue) / 100))
        : round2(Number(coupon.discountValue));

    if (coupon.maxDiscountAmount !== null) {
      discount = Math.min(discount, Number(coupon.maxDiscountAmount));
    }

    discount = Math.min(discount, Math.max(0, product.unitPrice - 1));
    discount = round2(Math.max(0, discount));

    const discountedSubtotal = round2(product.unitPrice - discount);
    const taxAmount = round2(discountedSubtotal * (product.taxPercentage / 100));
    const totalAmount = round2(discountedSubtotal + taxAmount);

    return {
      valid: true,
      couponId: coupon.id,
      code: coupon.code,
      discountAmount: discount,
      subtotalAmount: product.unitPrice,
      taxAmount,
      totalAmount,
      currency: product.currency,
    };
  }

  async validateCoupon(
    userId: string,
    input: { code: string; productType: 'COURSE' | 'TEST_SERIES'; productId: string },
  ): Promise<CouponValidationResult> {
    const product = await this.resolveProductPricing(userId, input.productType, input.productId);
    return this.evaluateCoupon(userId, input.code, input.productType, product);
  }

  async getCheckoutQuote(
    userId: string,
    productType: 'COURSE' | 'TEST_SERIES',
    productId: string,
  ) {
    const product = await this.resolveProductPricing(userId, productType, productId);
    const taxAmount = round2(product.unitPrice * (product.taxPercentage / 100));
    const totalAmount = round2(product.unitPrice + taxAmount);

    return {
      productType,
      productId: product.id,
      title: product.title,
      subtotalAmount: product.unitPrice,
      discountAmount: 0,
      taxPercentage: product.taxPercentage,
      taxAmount,
      totalAmount,
      currency: product.currency,
    };
  }

  async createOrder(
    userId: string,
    input: {
      productType: 'COURSE' | 'TEST_SERIES';
      productId: string;
      couponCode?: string;
    },
    ctx: AuditCtx,
  ): Promise<OrderSummary> {
    const product = await this.resolveProductPricing(userId, input.productType, input.productId);

    let couponId: string | null = null;
    let discountAmount = 0;
    let taxAmount = round2(product.unitPrice * (product.taxPercentage / 100));
    let totalAmount = round2(product.unitPrice + taxAmount);

    if (input.couponCode && input.couponCode.trim().length > 0) {
      const couponEval = await this.evaluateCoupon(
        userId,
        input.couponCode.trim(),
        input.productType,
        product,
      );
      couponId = couponEval.couponId;
      discountAmount = couponEval.discountAmount;
      taxAmount = couponEval.taxAmount;
      totalAmount = couponEval.totalAmount;
    }

    if (totalAmount < 1) {
      throw new AppError(
        'Order payable total must be at least 1.00.',
        400,
        'INVALID_ORDER_TOTAL',
      );
    }

    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const created = await paymentRepository.createOrderWithItem({
      orderNumber,
      userId,
      couponId,
      subtotalAmount: product.unitPrice,
      discountAmount,
      taxAmount,
      totalAmount,
      currency: product.currency,
      item: {
        productType: input.productType,
        productId: product.id,
        title: product.title,
        unitPrice: product.unitPrice,
        taxAmount,
        totalPrice: totalAmount,
      },
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'ORDER_CREATED',
      entityType: 'Order',
      entityId: created.id,
      metadata: {
        orderNumber: created.orderNumber,
        totalAmount: Number(created.totalAmount),
        productType: input.productType,
        productId: product.id,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeOrder(created);
  }

  async initiatePayment(
    userId: string,
    orderId: string,
    provider: PaymentGatewayProviderKind,
    ctx: AuditCtx,
  ): Promise<PaymentInitiationResponse> {
    const order = await paymentRepository.findOrderById(orderId);
    if (!order || order.userId !== userId) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }
    if (order.status === 'PAID' || order.status === 'REFUNDED') {
      throw new AppError('This order has already been paid.', 409, 'ORDER_ALREADY_PAID');
    }
    if (order.status === 'CANCELLED') {
      throw new AppError('Cancelled orders cannot initiate payment.', 400, 'ORDER_CANCELLED');
    }

    const user = await paymentRepository.findUserForCheckout(userId);
    if (!user) {
      throw new AppError('Student account not found.', 404, 'USER_NOT_FOUND');
    }

    const { credentials, isLiveMode } = await this.resolveGatewayContext(provider, true);
    const adapter = getPaymentGatewayAdapter(provider);

    const amount = Number(order.totalAmount);
    const payment = await paymentRepository.createPayment({
      orderId: order.id,
      provider,
      amount,
      currency: order.currency,
      status: 'INITIATED',
    });

    try {
      const productTitle = order.items.map((item) => item.title).join(', ') || 'LMS Purchase';
      const initResult = await adapter.initiatePayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentId: payment.id,
        amount,
        currency: order.currency,
        productTitle,
        customerName: user.fullName,
        customerEmail: user.email,
        customerPhone: user.phone || '9999999999',
        callbackBaseUrl: env.API_URL,
        frontendBaseUrl: env.FRONTEND_URL,
        credentials,
        isLiveMode,
      });

      await paymentRepository.updatePaymentFields(payment.id, {
        gatewayOrderId: initResult.gatewayOrderId,
        status: 'PENDING',
        gatewayPayload: (initResult.rawResponse ?? {}) as Prisma.InputJsonValue,
      });

      await auditService.log({
        userId: ctx.userId,
        action: 'PAYMENT_INITIATED',
        entityType: 'Payment',
        entityId: payment.id,
        metadata: { provider, orderId: order.id, gatewayOrderId: initResult.gatewayOrderId },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        paymentId: payment.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        provider,
        amount,
        currency: order.currency,
        isLiveMode,
        checkoutMode: initResult.checkoutMode,
        redirectUrl: initResult.redirectUrl,
        formActionUrl: initResult.formActionUrl,
        formFields: initResult.formFields,
        sdkPayload: initResult.sdkPayload,
      };
    } catch (error) {
      await paymentRepository.updatePaymentFields(payment.id, {
        status: 'FAILED',
        gatewayPayload: {
          error: error instanceof Error ? error.message : 'Payment initiation error',
        },
      });
      throw error;
    }
  }

  private async notifyAndLogPaymentSuccess(order: {
    id: string;
    orderNumber: string;
    userId: string;
    totalAmount: Prisma.Decimal;
    currency: string;
    user?: { email: string; fullName: string } | null;
    items: Array<{ productType: string; title: string }>;
  }) {
    const productSummary = order.items.map((i) => i.title).join(', ');
    await paymentRepository.createNotification({
      userId: order.userId,
      title: 'Payment Successful & Enrollment Activated',
      message: `Your payment of ${order.currency} ${Number(order.totalAmount).toFixed(2)} for ${productSummary} (${order.orderNumber}) was verified.`,
      type: 'SUCCESS',
      linkUrl: '/student/orders',
    });

    if (order.user?.email) {
      await emailDispatchService.queueEmail({
        templateCode: 'PAYMENT_SUCCESS',
        toEmail: order.user.email,
        subject: `Order Confirmed: ${order.orderNumber}`,
        previewText: `Payment received for ${productSummary}`,
        variables: {
          student_name: order.user.fullName,
          student_email: order.user.email,
          order_id: order.orderNumber,
          amount: `${order.currency} ${Number(order.totalAmount).toFixed(2)}`,
          course_name: productSummary,
          test_series_name: productSummary,
        },
      });
    }
  }

  async verifyClientPayment(
    userId: string,
    paymentId: string,
    providerPayload: Record<string, unknown>,
    ctx: AuditCtx,
  ): Promise<{ verified: boolean; status: string; order: OrderSummary }> {
    const payment = await paymentRepository.findPaymentById(paymentId);
    if (!payment || payment.order.userId !== userId) {
      throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    if (payment.status === 'SUCCESS' && payment.order.status === 'PAID') {
      return {
        verified: true,
        status: 'SUCCESS',
        order: serializeOrder(payment.order),
      };
    }

    const provider = payment.provider as PaymentGatewayProviderKind;
    const { credentials, isLiveMode } = await this.resolveGatewayContext(provider, false);
    const adapter = getPaymentGatewayAdapter(provider);

    const verification = await adapter.verifyClientPayment({
      paymentId: payment.id,
      orderNumber: payment.order.orderNumber,
      expectedAmount: Number(payment.amount),
      expectedCurrency: payment.currency,
      gatewayOrderId: payment.gatewayOrderId,
      providerPayload,
      credentials,
      isLiveMode,
    });

    if (!verification.verified || verification.status !== 'SUCCESS') {
      if (verification.status === 'FAILED') {
        await paymentRepository.markPaymentAndOrderFailed(
          payment.id,
          payment.orderId,
          (verification.rawResponse ?? providerPayload) as Prisma.InputJsonValue,
        );
        if (payment.order.user?.email) {
          await emailDispatchService.queueEmail({
            templateCode: 'PAYMENT_FAILED',
            toEmail: payment.order.user.email,
            subject: `Payment Failed: ${payment.order.orderNumber}`,
            variables: {
              student_name: payment.order.user.fullName,
              student_email: payment.order.user.email,
              order_id: payment.order.orderNumber,
              amount: `${payment.currency} ${Number(payment.amount).toFixed(2)}`,
            },
          });
        }
      }
      const latestOrder = await paymentRepository.findOrderById(payment.orderId);
      return {
        verified: false,
        status: verification.status,
        order: serializeOrder(latestOrder ?? payment.order),
      };
    }

    if (
      verification.paidAmount !== undefined &&
      Math.abs(verification.paidAmount - Number(payment.amount)) > 0.01
    ) {
      await paymentRepository.markPaymentAndOrderFailed(payment.id, payment.orderId, {
        mismatch: true,
        expected: Number(payment.amount),
        received: verification.paidAmount,
      });
      throw new AppError('Verified payment amount does not match order total.', 400, 'AMOUNT_MISMATCH');
    }

    if (
      verification.paidCurrency &&
      verification.paidCurrency.toUpperCase() !== payment.currency.toUpperCase()
    ) {
      await paymentRepository.markPaymentAndOrderFailed(payment.id, payment.orderId, {
        currencyMismatch: true,
        expected: payment.currency,
        received: verification.paidCurrency,
      });
      throw new AppError('Verified payment currency mismatch.', 400, 'CURRENCY_MISMATCH');
    }

    const fulfillment = await paymentRepository.fulfillVerifiedPaymentTransaction({
      paymentId: payment.id,
      gatewayTransactionId: verification.gatewayTransactionId,
      gatewayPayload: (verification.rawResponse ?? providerPayload) as Prisma.InputJsonValue,
    });

    if (fulfillment && !fulfillment.alreadyFulfilled) {
      await this.notifyAndLogPaymentSuccess(fulfillment.order);
      await auditService.log({
        userId: ctx.userId,
        action: 'PAYMENT_VERIFIED',
        entityType: 'Payment',
        entityId: payment.id,
        metadata: {
          orderId: payment.orderId,
          provider,
          gatewayTransactionId: verification.gatewayTransactionId,
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });
    }

    const latestOrder = await paymentRepository.findOrderById(payment.orderId);
    return {
      verified: true,
      status: 'SUCCESS',
      order: serializeOrder(latestOrder ?? payment.order),
    };
  }

  async recordClientFailure(
    userId: string,
    paymentId: string,
    reasonPayload: Record<string, unknown>,
    ctx: AuditCtx,
  ): Promise<OrderSummary> {
    const payment = await paymentRepository.findPaymentById(paymentId);
    if (!payment || payment.order.userId !== userId) {
      throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    if (payment.order.status !== 'PAID') {
      const isCancelled = reasonPayload.cancelled === true;
      await paymentRepository.markPaymentAndOrderFailed(
        payment.id,
        payment.orderId,
        reasonPayload as Prisma.InputJsonValue,
        isCancelled ? 'CANCELLED' : 'FAILED',
      );
      await auditService.log({
        userId: ctx.userId,
        action: isCancelled ? 'PAYMENT_CANCELLED' : 'PAYMENT_FAILED',
        entityType: 'Payment',
        entityId: payment.id,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });
    }

    const latestOrder = await paymentRepository.findOrderById(payment.orderId);
    return serializeOrder(latestOrder ?? payment.order);
  }

  async processWebhook(
    provider: PaymentGatewayProviderKind,
    rawBody: string,
    parsedBody: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const { credentials, isLiveMode } = await this.resolveGatewayContext(provider, false);
    const adapter = getPaymentGatewayAdapter(provider);

    const webhookResult = await adapter.verifyWebhook({
      rawBody,
      parsedBody,
      headers,
      credentials,
      isLiveMode,
    });

    const existingEvent = await paymentRepository.findWebhookEvent(provider, webhookResult.eventId);
    if (existingEvent?.processedAt) {
      return {
        duplicate: true,
        processed: false,
        eventId: webhookResult.eventId,
      };
    }

    await paymentRepository.upsertWebhookEvent({
      provider,
      eventId: webhookResult.eventId,
      eventType: webhookResult.eventType,
      signatureValid: webhookResult.signatureValid,
      payload: parsedBody as Prisma.InputJsonValue,
    });

    if (!webhookResult.signatureValid) {
      await auditService.log({
        action: 'WEBHOOK_INVALID_SIGNATURE',
        entityType: 'PaymentWebhookEvent',
        entityId: `${provider}:${webhookResult.eventId}`,
      });
      throw new AppError('Invalid webhook signature.', 400, 'INVALID_WEBHOOK_SIGNATURE');
    }

    if (webhookResult.gatewayOrderId) {
      const payment = await paymentRepository.findPaymentByGatewayOrderId(
        provider,
        webhookResult.gatewayOrderId,
      );

      if (payment) {
        if (webhookResult.status === 'SUCCESS') {
          const amountMatches =
            webhookResult.amount === undefined ||
            Math.abs(webhookResult.amount - Number(payment.amount)) <= 0.01;
          const currencyMatches =
            !webhookResult.currency ||
            webhookResult.currency.toUpperCase() === payment.currency.toUpperCase();

          if (amountMatches && currencyMatches) {
            const fulfillment = await paymentRepository.fulfillVerifiedPaymentTransaction({
              paymentId: payment.id,
              gatewayTransactionId: webhookResult.gatewayTransactionId,
              gatewayPayload: parsedBody as Prisma.InputJsonValue,
            });
            if (fulfillment && !fulfillment.alreadyFulfilled) {
              await this.notifyAndLogPaymentSuccess(fulfillment.order);
              await auditService.log({
                action: 'PAYMENT_VERIFIED_WEBHOOK',
                entityType: 'Payment',
                entityId: payment.id,
                metadata: { provider, eventId: webhookResult.eventId },
              });
            }
          }
        } else if (webhookResult.status === 'FAILED') {
          await paymentRepository.markPaymentAndOrderFailed(
            payment.id,
            payment.orderId,
            parsedBody as Prisma.InputJsonValue,
          );
        }
      }
    }

    await paymentRepository.markWebhookProcessed(provider, webhookResult.eventId);
    return {
      duplicate: false,
      processed: true,
      eventId: webhookResult.eventId,
      status: webhookResult.status,
    };
  }

  async getStudentOrder(userId: string, orderId: string): Promise<OrderSummary> {
    const order = await paymentRepository.findOrderById(orderId);
    if (!order || order.userId !== userId) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }
    return serializeOrder(order);
  }

  async listStudentOrders(
    userId: string,
    params: { page: number; pageSize: number; status?: OrderSummary['status'] },
  ) {
    const { items, total } = await paymentRepository.listStudentOrders(userId, params);
    return {
      items: items.map(serializeOrder),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  async listAdminOrders(params: {
    page: number;
    pageSize: number;
    search?: string;
    status?: OrderSummary['status'];
  }) {
    const { items, total } = await paymentRepository.listAdminOrders(params);
    return {
      items: items.map(serializeOrder),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  async issueRefund(
    paymentId: string,
    input: { amount: number; reason?: string; revokeEnrollment: boolean },
    ctx: AuditCtx,
  ) {
    const payment = await paymentRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError('Payment not found.', 404, 'PAYMENT_NOT_FOUND');
    }
    if (payment.status !== 'SUCCESS' && payment.order.status !== 'PARTIALLY_REFUNDED') {
      throw new AppError(
        'Only successful payments can be refunded.',
        400,
        'PAYMENT_NOT_REFUNDABLE',
      );
    }
    if (!payment.gatewayTransactionId) {
      throw new AppError(
        'Gateway transaction ID is missing for this payment.',
        400,
        'MISSING_TRANSACTION_ID',
      );
    }

    const alreadyRefunded = payment.refunds
      .filter((r) => r.status === 'COMPLETED' || r.status === 'PROCESSING')
      .reduce((sum, r) => sum + Number(r.amount), 0);

    const refundableBalance = round2(Number(payment.amount) - alreadyRefunded);
    if (input.amount > refundableBalance + 0.001) {
      throw new AppError(
        `Refund amount exceeds refundable balance (${refundableBalance.toFixed(2)}).`,
        400,
        'REFUND_EXCEEDS_BALANCE',
      );
    }

    const provider = payment.provider as PaymentGatewayProviderKind;
    const { credentials, isLiveMode } = await this.resolveGatewayContext(provider, false);
    const adapter = getPaymentGatewayAdapter(provider);

    const gatewayRefund = await adapter.initiateRefund({
      gatewayTransactionId: payment.gatewayTransactionId,
      gatewayOrderId: payment.gatewayOrderId,
      amount: input.amount,
      currency: payment.currency,
      reason: input.reason,
      credentials,
      isLiveMode,
    });

    if (!gatewayRefund.accepted) {
      throw new AppError('Payment gateway rejected the refund request.', 502, 'REFUND_REJECTED');
    }

    const refund = await paymentRepository.createAndApplyRefundTransaction({
      paymentId: payment.id,
      amount: input.amount,
      reason: input.reason ?? null,
      gatewayRefundId: gatewayRefund.gatewayRefundId,
      status: gatewayRefund.status,
      revokeEnrollment: input.revokeEnrollment,
    });

    await paymentRepository.createNotification({
      userId: payment.order.userId,
      title: 'Refund Initiated',
      message: `A refund of ${payment.currency} ${input.amount.toFixed(2)} for order ${payment.order.orderNumber} has been initiated.`,
      type: 'INFO',
      linkUrl: '/student/orders',
    });

    if (payment.order.user?.email) {
      await emailDispatchService.queueEmail({
        templateCode: 'REFUND_NOTIFICATION',
        toEmail: payment.order.user.email,
        subject: `Refund Processed: ${payment.order.orderNumber}`,
        variables: {
          student_name: payment.order.user.fullName,
          student_email: payment.order.user.email,
          order_id: payment.order.orderNumber,
          amount: `${payment.currency} ${input.amount.toFixed(2)}`,
        },
      });
    }

    await auditService.log({
      userId: ctx.userId,
      action: 'REFUND_ISSUED',
      entityType: 'Refund',
      entityId: refund?.id ?? payment.id,
      metadata: {
        paymentId: payment.id,
        amount: input.amount,
        revokeEnrollment: input.revokeEnrollment,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    const refreshedOrder = await paymentRepository.findOrderById(payment.orderId);
    return {
      refund,
      order: refreshedOrder ? serializeOrder(refreshedOrder) : null,
    };
  }

  async reconcilePayment(paymentId: string, ctx: AuditCtx): Promise<OrderSummary> {
    const payment = await paymentRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError('Payment not found.', 404, 'PAYMENT_NOT_FOUND');
    }
    if (payment.status === 'SUCCESS' && payment.order.status === 'PAID') {
      return serializeOrder(payment.order);
    }

    const provider = payment.provider as PaymentGatewayProviderKind;
    const { credentials, isLiveMode } = await this.resolveGatewayContext(provider, false);
    const adapter = getPaymentGatewayAdapter(provider);

    const verification = await adapter.verifyClientPayment({
      paymentId: payment.id,
      orderNumber: payment.order.orderNumber,
      expectedAmount: Number(payment.amount),
      expectedCurrency: payment.currency,
      gatewayOrderId: payment.gatewayOrderId,
      providerPayload: {},
      credentials,
      isLiveMode,
    });

    if (
      verification.verified &&
      verification.status === 'SUCCESS' &&
      (verification.paidAmount === undefined ||
        Math.abs(verification.paidAmount - Number(payment.amount)) <= 0.01)
    ) {
      const fulfillment = await paymentRepository.fulfillVerifiedPaymentTransaction({
        paymentId: payment.id,
        gatewayTransactionId: verification.gatewayTransactionId,
        gatewayPayload: (verification.rawResponse ?? {}) as Prisma.InputJsonValue,
      });
      if (fulfillment && !fulfillment.alreadyFulfilled) {
        await this.notifyAndLogPaymentSuccess(fulfillment.order);
      }
    } else if (verification.status === 'FAILED') {
      await paymentRepository.markPaymentAndOrderFailed(
        payment.id,
        payment.orderId,
        (verification.rawResponse ?? {}) as Prisma.InputJsonValue,
      );
    }

    await auditService.log({
      userId: ctx.userId,
      action: 'PAYMENT_RECONCILED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { status: verification.status },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    const latestOrder = await paymentRepository.findOrderById(payment.orderId);
    return serializeOrder(latestOrder ?? payment.order);
  }
}

export const paymentService = new PaymentService();
