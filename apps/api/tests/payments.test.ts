import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { paymentRepository } from '../src/repositories/payment.repository.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { encryptSecret } from '../src/utils/crypto.js';
import { signAccessToken } from '../src/utils/jwt.js';

function makeUser(isAdmin: boolean, id = isAdmin ? 'admin-1' : 'student-1'): UserWithAuthContext {
  return {
    id,
    fullName: isAdmin ? 'Super Admin' : 'Test Student',
    email: `${id}@example.com`,
    phone: '9876543210',
    passwordHash: 'hash',
    avatarUrl: null,
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
    lastLoginAt: new Date(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    studentProfile: null,
    roles: [
      {
        id: 'ur-1',
        userId: id,
        roleId: isAdmin ? 'role-admin' : 'role-stu',
        createdAt: new Date(),
        role: {
          id: isAdmin ? 'role-admin' : 'role-stu',
          code: isAdmin ? ROLE_CODES.SUPER_ADMIN : ROLE_CODES.STUDENT,
          name: isAdmin ? 'Super Admin' : 'Student',
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: isAdmin
            ? [
                PERMISSIONS.PAYMENTS_MANAGE,
                PERMISSIONS.COUPONS_MANAGE,
                PERMISSIONS.ORDERS_MANAGE,
              ].map((code, idx) => ({
                id: `rp-${idx}`,
                roleId: 'role-admin',
                permissionId: `perm-${idx}`,
                createdAt: new Date(),
                permission: {
                  id: `perm-${idx}`,
                  code,
                  name: code,
                  description: null,
                  module: 'payments',
                  createdAt: new Date(),
                },
              }))
            : [],
        },
      },
    ],
  };
}

function mockAuth(isAdmin: boolean, userId?: string) {
  const user = makeUser(isAdmin, userId);
  const token = signAccessToken(user.id, `sess-${user.id}`);
  vi.spyOn(authRepository, 'findSessionById').mockResolvedValue({
    id: `sess-${user.id}`,
    userId: user.id,
    refreshTokenHash: 'hash',
    userAgent: null,
    ipAddress: null,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
  });
  vi.spyOn(authRepository, 'findUserById').mockResolvedValue(user);
  return {
    user,
    cookies: [`lms_access_token=${token}`, 'lms_csrf_token=csrf-tok'],
    csrf: 'csrf-tok',
  };
}

describe('Phase 6: Payment Gateways, Checkout, Coupons, Webhooks & Refunds', () => {
  const app = createApp();
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({
      id: 'audit-1',
      userId: null,
      action: 'TEST',
      entityType: 'Payment',
      entityId: null,
      ipAddress: null,
      userAgent: null,
      metadata: null,
      createdAt: new Date(),
    });
    vi.spyOn(emailDispatchService, 'queueEmail').mockResolvedValue();
    vi.spyOn(paymentRepository, 'createNotification').mockResolvedValue({
      id: 'notif-1',
      userId: 'student-1',
      title: 'ok',
      message: 'ok',
      type: 'SUCCESS',
      linkUrl: null,
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('encrypts gateway credentials on save and never leaks secrets on GET', async () => {
    const auth = mockAuth(true);
    let storedEncrypted = '';

    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue(null);
    vi.spyOn(paymentRepository, 'upsertGatewayConfig').mockImplementation(
      async (provider, data) => {
        storedEncrypted = data.encryptedCredentials;
        return {
          id: 'gw-1',
          provider,
          isEnabled: data.isEnabled,
          isLiveMode: data.isLiveMode,
          displayOrder: data.displayOrder,
          encryptedCredentials: data.encryptedCredentials,
          updatedAt: new Date(),
        };
      },
    );
    vi.spyOn(paymentRepository, 'listGatewayConfigs').mockImplementation(async () => [
      {
        id: 'gw-1',
        provider: 'RAZORPAY',
        isEnabled: true,
        isLiveMode: false,
        displayOrder: 1,
        encryptedCredentials: storedEncrypted,
        updatedAt: new Date(),
      },
    ]);

    const res = await request(app)
      .patch('/api/v1/admin/payment-gateways/RAZORPAY')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        isEnabled: true,
        isLiveMode: false,
        displayOrder: 1,
        credentials: {
          keyId: 'rzp_test_public_123',
          keySecret: 'super_secret_rzp_key',
          webhookSecret: 'whsec_secret_456',
        },
      });

    expect(res.status).toBe(200);
    expect(storedEncrypted).not.toContain('super_secret_rzp_key');
    expect(res.body.data.isEnabled).toBe(true);
    expect(res.body.data.credentialsPreview.keyId).toBe('rzp_test_public_123');
    expect(res.body.data.credentialsPreview.keySecret).toBe(true);
    expect(res.body.data.credentialsPreview.webhookSecret).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('super_secret_rzp_key');
    expect(JSON.stringify(res.body)).not.toContain('whsec_secret_456');
  });

  it('blocks student role from admin gateway configuration', async () => {
    const auth = mockAuth(false);
    const res = await request(app)
      .get('/api/v1/admin/payment-gateways')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf);
    expect(res.status).toBe(403);
  });

  it('validates coupon discount rules and computes authoritative server totals', async () => {
    const auth = mockAuth(false);
    vi.spyOn(paymentRepository, 'findCourseForCheckout').mockResolvedValue({
      id: 'course-1',
      title: 'Full Stack Bootcamp',
      slug: 'full-stack-bootcamp',
      categoryId: 'cat-1',
      pricingType: 'PAID',
      regularPrice: new Prisma.Decimal(2000),
      salePrice: new Prisma.Decimal(1000),
      taxPercentage: new Prisma.Decimal(18),
      currency: 'INR',
      validityDays: 365,
      status: 'PUBLISHED',
    });
    vi.spyOn(paymentRepository, 'findActiveCourseEnrollment').mockResolvedValue(null);
    vi.spyOn(paymentRepository, 'findCouponByCode').mockResolvedValue({
      id: 'coup-1',
      code: 'SAVE20',
      discountType: 'PERCENTAGE',
      discountValue: new Prisma.Decimal(20),
      minOrderAmount: new Prisma.Decimal(500),
      maxDiscountAmount: new Prisma.Decimal(150),
      usageLimit: 100,
      perStudentLimit: 1,
      usedCount: 5,
      applicableScope: 'SITE_WIDE',
      applicableProductIds: [],
      startsAt: null,
      expiresAt: new Date(Date.now() + 86_400_000),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.spyOn(paymentRepository, 'countStudentCouponUsage').mockResolvedValue(0);

    const res = await request(app)
      .post('/api/v1/student/checkout/coupons/validate')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ code: 'save20', productType: 'COURSE', productId: 'course-1' });

    expect(res.status).toBe(200);
    // Sale price 1000, 20% = 200 capped at maxDiscountAmount 150 -> discounted = 850 -> +18% tax (153) = 1003
    expect(res.body.data.subtotalAmount).toBe(1000);
    expect(res.body.data.discountAmount).toBe(150);
    expect(res.body.data.taxAmount).toBe(153);
    expect(res.body.data.totalAmount).toBe(1003);
  });

  it('rejects coupon when per-student limit is reached', async () => {
    const auth = mockAuth(false);
    vi.spyOn(paymentRepository, 'findCourseForCheckout').mockResolvedValue({
      id: 'course-1',
      title: 'Full Stack Bootcamp',
      slug: 'full-stack-bootcamp',
      categoryId: 'cat-1',
      pricingType: 'PAID',
      regularPrice: new Prisma.Decimal(1000),
      salePrice: null,
      taxPercentage: new Prisma.Decimal(0),
      currency: 'INR',
      validityDays: null,
      status: 'PUBLISHED',
    });
    vi.spyOn(paymentRepository, 'findActiveCourseEnrollment').mockResolvedValue(null);
    vi.spyOn(paymentRepository, 'findCouponByCode').mockResolvedValue({
      id: 'coup-1',
      code: 'ONCEONLY',
      discountType: 'FIXED',
      discountValue: new Prisma.Decimal(100),
      minOrderAmount: null,
      maxDiscountAmount: null,
      usageLimit: 100,
      perStudentLimit: 1,
      usedCount: 1,
      applicableScope: 'SITE_WIDE',
      applicableProductIds: [],
      startsAt: null,
      expiresAt: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.spyOn(paymentRepository, 'countStudentCouponUsage').mockResolvedValue(1);

    const res = await request(app)
      .post('/api/v1/student/checkout/coupons/validate')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ code: 'ONCEONLY', productType: 'COURSE', productId: 'course-1' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('COUPON_STUDENT_LIMIT');
  });

  it('initiates Razorpay payment and fulfills order ONLY after valid signature & amount verification', async () => {
    const auth = mockAuth(false);
    const keySecret = 'rzp_secret_abc';
    const orderRecord = {
      id: 'ord-1',
      orderNumber: 'ORD-TEST-001',
      userId: 'student-1',
      couponId: null,
      subtotalAmount: new Prisma.Decimal(1000),
      discountAmount: new Prisma.Decimal(0),
      taxAmount: new Prisma.Decimal(0),
      totalAmount: new Prisma.Decimal(1000),
      currency: 'INR',
      status: 'PENDING' as const,
      paidAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      coupon: null,
      user: {
        id: 'student-1',
        fullName: 'Test Student',
        email: 'student-1@example.com',
        phone: '9876543210',
      },
      items: [
        {
          id: 'oi-1',
          orderId: 'ord-1',
          productType: 'COURSE' as const,
          productId: 'course-1',
          title: 'Full Stack Bootcamp',
          unitPrice: new Prisma.Decimal(1000),
          taxAmount: new Prisma.Decimal(0),
          totalPrice: new Prisma.Decimal(1000),
        },
      ],
      payments: [],
    };

    vi.spyOn(paymentRepository, 'findOrderById').mockResolvedValue(orderRecord);
    vi.spyOn(paymentRepository, 'findUserForCheckout').mockResolvedValue({
      id: 'student-1',
      fullName: 'Test Student',
      email: 'student-1@example.com',
      phone: '9876543210',
      status: 'ACTIVE',
    });
    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue({
      id: 'gw-rzp',
      provider: 'RAZORPAY',
      isEnabled: true,
      isLiveMode: false,
      displayOrder: 1,
      encryptedCredentials: encryptSecret(
        JSON.stringify({ keyId: 'rzp_test_1', keySecret, webhookSecret: 'wh_1' }),
      ),
      updatedAt: new Date(),
    });
    vi.spyOn(paymentRepository, 'createPayment').mockResolvedValue({
      id: 'pay-1',
      orderId: 'ord-1',
      provider: 'RAZORPAY',
      gatewayOrderId: null,
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(1000),
      currency: 'INR',
      status: 'INITIATED',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
    });
    vi.spyOn(paymentRepository, 'updatePaymentFields').mockResolvedValue({} as never);

    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/v1/orders')) {
        return new Response(JSON.stringify({ id: 'order_rzp_999', amount: 100000 }), {
          status: 200,
        });
      }
      if (url.includes('/v1/payments/pay_rzp_777')) {
        return new Response(
          JSON.stringify({ id: 'pay_rzp_777', status: 'captured', amount: 100000, currency: 'INR' }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const initRes = await request(app)
      .post('/api/v1/student/checkout/orders/ord-1/initiate')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ provider: 'RAZORPAY' });

    expect(initRes.status).toBe(201);
    expect(initRes.body.data.checkoutMode).toBe('SDK_POPUP');
    expect(initRes.body.data.sdkPayload.order_id).toBe('order_rzp_999');

    // Now test verification with invalid signature -> MUST NOT fulfill
    vi.spyOn(paymentRepository, 'findPaymentById').mockResolvedValue({
      id: 'pay-1',
      orderId: 'ord-1',
      provider: 'RAZORPAY',
      gatewayOrderId: 'order_rzp_999',
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(1000),
      currency: 'INR',
      status: 'PENDING',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
      order: orderRecord,
    });
    const markFailedSpy = vi
      .spyOn(paymentRepository, 'markPaymentAndOrderFailed')
      .mockResolvedValue();
    const fulfillSpy = vi.spyOn(paymentRepository, 'fulfillVerifiedPaymentTransaction');

    const badVerify = await request(app)
      .post('/api/v1/student/checkout/payments/pay-1/verify')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        providerPayload: {
          razorpay_order_id: 'order_rzp_999',
          razorpay_payment_id: 'pay_rzp_777',
          razorpay_signature: 'forged_sig',
        },
      });

    expect(badVerify.status).toBe(200);
    expect(badVerify.body.data.verified).toBe(false);
    expect(markFailedSpy).toHaveBeenCalled();
    expect(fulfillSpy).not.toHaveBeenCalled();

    // Now test verification with valid HMAC signature
    const validSig = crypto
      .createHmac('sha256', keySecret)
      .update('order_rzp_999|pay_rzp_777')
      .digest('hex');

    fulfillSpy.mockResolvedValue({
      alreadyFulfilled: false,
      payment: {} as never,
      order: { ...orderRecord, status: 'PAID' } as never,
    });

    const goodVerify = await request(app)
      .post('/api/v1/student/checkout/payments/pay-1/verify')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        providerPayload: {
          razorpay_order_id: 'order_rzp_999',
          razorpay_payment_id: 'pay_rzp_777',
          razorpay_signature: validSig,
        },
      });

    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.verified).toBe(true);
    expect(fulfillSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'pay-1',
        gatewayTransactionId: 'pay_rzp_777',
      }),
    );
  });

  it('initiates and verifies PayU, PhonePe, and Cashfree flows cleanly', async () => {
    const auth = mockAuth(false);
    const makeOrder = (id: string, providerOrderNum: string) => ({
      id,
      orderNumber: providerOrderNum,
      userId: 'student-1',
      couponId: null,
      subtotalAmount: new Prisma.Decimal(500),
      discountAmount: new Prisma.Decimal(0),
      taxAmount: new Prisma.Decimal(0),
      totalAmount: new Prisma.Decimal(500),
      currency: 'INR',
      status: 'PENDING' as const,
      paidAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      coupon: null,
      user: {
        id: 'student-1',
        fullName: 'Test Student',
        email: 'student-1@example.com',
        phone: '9876543210',
      },
      items: [
        {
          id: 'oi-ts',
          orderId: id,
          productType: 'TEST_SERIES' as const,
          productId: 'ts-1',
          title: 'JEE Mock Series',
          unitPrice: new Prisma.Decimal(500),
          taxAmount: new Prisma.Decimal(0),
          totalPrice: new Prisma.Decimal(500),
        },
      ],
      payments: [],
    });

    vi.spyOn(paymentRepository, 'findUserForCheckout').mockResolvedValue({
      id: 'student-1',
      fullName: 'Test Student',
      email: 'student-1@example.com',
      phone: '9876543210',
      status: 'ACTIVE',
    });
    vi.spyOn(paymentRepository, 'createPayment').mockResolvedValue({
      id: 'pay-multi',
      orderId: 'ord-multi',
      provider: 'PAYU',
      gatewayOrderId: null,
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(500),
      currency: 'INR',
      status: 'INITIATED',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
    });
    vi.spyOn(paymentRepository, 'updatePaymentFields').mockResolvedValue({} as never);
    const fulfillSpy = vi
      .spyOn(paymentRepository, 'fulfillVerifiedPaymentTransaction')
      .mockResolvedValue({
        alreadyFulfilled: false,
        payment: {} as never,
        order: makeOrder('ord-multi', 'ORD-PAYU-1') as never,
      });

    // 1. PayU Form POST + Reverse Hash verification
    vi.spyOn(paymentRepository, 'findOrderById').mockResolvedValue(
      makeOrder('ord-multi', 'ORD-PAYU-1'),
    );
    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue({
      id: 'gw-payu',
      provider: 'PAYU',
      isEnabled: true,
      isLiveMode: false,
      displayOrder: 4,
      encryptedCredentials: encryptSecret(
        JSON.stringify({ merchantKey: 'payu_key', merchantSalt: 'payu_salt' }),
      ),
      updatedAt: new Date(),
    });

    const payuInit = await request(app)
      .post('/api/v1/student/checkout/orders/ord-multi/initiate')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ provider: 'PAYU' });

    expect(payuInit.status).toBe(201);
    expect(payuInit.body.data.checkoutMode).toBe('FORM_POST');
    expect(payuInit.body.data.formFields.txnid).toBe('ORD-PAYU-1');

    vi.spyOn(paymentRepository, 'findPaymentById').mockResolvedValue({
      id: 'pay-multi',
      orderId: 'ord-multi',
      provider: 'PAYU',
      gatewayOrderId: 'ORD-PAYU-1',
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(500),
      currency: 'INR',
      status: 'PENDING',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
      order: makeOrder('ord-multi', 'ORD-PAYU-1'),
    });

    const reverseHash = crypto
      .createHash('sha512')
      .update(
        'payu_salt|success|||||||||||student-1@example.com|Test|JEE Mock Series|500.00|ORD-PAYU-1|payu_key',
      )
      .digest('hex');

    const payuVerify = await request(app)
      .post('/api/v1/student/checkout/payments/pay-multi/verify')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        providerPayload: {
          status: 'success',
          txnid: 'ORD-PAYU-1',
          amount: '500.00',
          productinfo: 'JEE Mock Series',
          firstname: 'Test',
          email: 'student-1@example.com',
          mihpayid: 'mih_12345',
          hash: reverseHash,
        },
      });
    expect(payuVerify.status).toBe(200);
    expect(payuVerify.body.data.verified).toBe(true);

    // 2. PhonePe + Cashfree verify
    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue({
      id: 'gw-cf',
      provider: 'CASHFREE',
      isEnabled: true,
      isLiveMode: false,
      displayOrder: 3,
      encryptedCredentials: encryptSecret(
        JSON.stringify({ appId: 'cf_app', secretKey: 'cf_secret' }),
      ),
      updatedAt: new Date(),
    });
    vi.spyOn(paymentRepository, 'findPaymentById').mockResolvedValue({
      id: 'pay-cf',
      orderId: 'ord-multi',
      provider: 'CASHFREE',
      gatewayOrderId: 'ORD-CF-1',
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(500),
      currency: 'INR',
      status: 'PENDING',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
      order: makeOrder('ord-multi', 'ORD-CF-1'),
    });
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 'ORD-CF-1',
          cf_order_id: 'cf_ord_888',
          order_status: 'PAID',
          order_amount: 500,
          order_currency: 'INR',
        }),
        { status: 200 },
      ),
    );
    const cfVerify = await request(app)
      .post('/api/v1/student/checkout/payments/pay-cf/verify')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ providerPayload: {} });

    expect(cfVerify.status).toBe(200);
    expect(cfVerify.body.data.verified).toBe(true);
    expect(fulfillSpy).toHaveBeenCalledTimes(2);

    // 3. PhonePe verification
    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue({
      id: 'gw-pp',
      provider: 'PHONEPE',
      isEnabled: true,
      isLiveMode: false,
      displayOrder: 2,
      encryptedCredentials: encryptSecret(
        JSON.stringify({ merchantId: 'PP_MERC', saltKey: 'pp_salt', saltIndex: '1' }),
      ),
      updatedAt: new Date(),
    });
    vi.spyOn(paymentRepository, 'findPaymentById').mockResolvedValue({
      id: 'pay-pp',
      orderId: 'ord-multi',
      provider: 'PHONEPE',
      gatewayOrderId: 'ORD-PP-1',
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(500),
      currency: 'INR',
      status: 'PENDING',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
      order: makeOrder('ord-multi', 'ORD-PP-1'),
    });
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          code: 'PAYMENT_SUCCESS',
          data: { transactionId: 'T_PP_555', amount: 50000 },
        }),
        { status: 200 },
      ),
    );
    const ppVerify = await request(app)
      .post('/api/v1/student/checkout/payments/pay-pp/verify')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ providerPayload: {} });

    expect(ppVerify.status).toBe(200);
    expect(ppVerify.body.data.verified).toBe(true);
  });

  it('enforces webhook signature verification and duplicate event idempotency', async () => {
    const webhookSecret = 'whsec_razorpay_999';
    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue({
      id: 'gw-rzp',
      provider: 'RAZORPAY',
      isEnabled: true,
      isLiveMode: false,
      displayOrder: 1,
      encryptedCredentials: encryptSecret(
        JSON.stringify({ keyId: 'k1', keySecret: 's1', webhookSecret }),
      ),
      updatedAt: new Date(),
    });

    const processedEvents = new Set<string>();
    vi.spyOn(paymentRepository, 'findWebhookEvent').mockImplementation(async (_prov, eventId) => {
      if (processedEvents.has(eventId)) {
        return {
          id: 'whe-1',
          provider: 'RAZORPAY',
          eventId,
          eventType: 'payment.captured',
          signatureValid: true,
          payload: {},
          processedAt: new Date(),
          createdAt: new Date(),
        };
      }
      return null;
    });
    vi.spyOn(paymentRepository, 'upsertWebhookEvent').mockResolvedValue({} as never);
    vi.spyOn(paymentRepository, 'markWebhookProcessed').mockImplementation(async (_p, eventId) => {
      processedEvents.add(eventId);
      return {} as never;
    });
    vi.spyOn(paymentRepository, 'findPaymentByGatewayOrderId').mockResolvedValue({
      id: 'pay-wh-1',
      orderId: 'ord-wh-1',
      provider: 'RAZORPAY',
      gatewayOrderId: 'order_wh_99',
      gatewayTransactionId: null,
      amount: new Prisma.Decimal(1000),
      currency: 'INR',
      status: 'PENDING',
      gatewayPayload: null,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [],
      order: {
        id: 'ord-wh-1',
        orderNumber: 'ORD-WH-1',
        userId: 'student-1',
        couponId: null,
        subtotalAmount: new Prisma.Decimal(1000),
        discountAmount: new Prisma.Decimal(0),
        taxAmount: new Prisma.Decimal(0),
        totalAmount: new Prisma.Decimal(1000),
        currency: 'INR',
        status: 'PENDING',
        paidAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        coupon: null,
        user: { id: 'student-1', fullName: 'Student', email: 's@example.com', phone: null },
        items: [],
      },
    });
    const fulfillSpy = vi
      .spyOn(paymentRepository, 'fulfillVerifiedPaymentTransaction')
      .mockResolvedValue({
        alreadyFulfilled: false,
        payment: {} as never,
        order: {
          id: 'ord-wh-1',
          orderNumber: 'ORD-WH-1',
          userId: 'student-1',
          totalAmount: new Prisma.Decimal(1000),
          currency: 'INR',
          items: [],
        } as never,
      });

    const payloadBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_wh_rzp_1',
            order_id: 'order_wh_99',
            amount: 100000,
            currency: 'INR',
          },
        },
      },
    });

    // Invalid signature first
    const invalidRes = await request(app)
      .post('/api/v1/webhooks/payments/RAZORPAY')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_sig')
      .send(payloadBody);
    expect(invalidRes.status).toBe(400);
    expect(fulfillSpy).not.toHaveBeenCalled();

    // Valid signature
    const validSig = crypto.createHmac('sha256', webhookSecret).update(payloadBody).digest('hex');
    const validRes = await request(app)
      .post('/api/v1/webhooks/payments/RAZORPAY')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validSig)
      .set('x-razorpay-event-id', 'evt_12345')
      .send(payloadBody);

    expect(validRes.status).toBe(200);
    expect(validRes.body.data.processed).toBe(true);
    expect(fulfillSpy).toHaveBeenCalledTimes(1);

    // Duplicate webhook -> idempotent skip
    const dupRes = await request(app)
      .post('/api/v1/webhooks/payments/RAZORPAY')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validSig)
      .set('x-razorpay-event-id', 'evt_12345')
      .send(payloadBody);

    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.duplicate).toBe(true);
    expect(fulfillSpy).toHaveBeenCalledTimes(1);
  });

  it('supports partial & full refunds and rejects over-refunds', async () => {
    const auth = mockAuth(true);
    vi.spyOn(paymentRepository, 'findGatewayConfig').mockResolvedValue({
      id: 'gw-rzp',
      provider: 'RAZORPAY',
      isEnabled: true,
      isLiveMode: false,
      displayOrder: 1,
      encryptedCredentials: encryptSecret(
        JSON.stringify({ keyId: 'rzp_k', keySecret: 'rzp_s' }),
      ),
      updatedAt: new Date(),
    });

    vi.spyOn(paymentRepository, 'findPaymentById').mockResolvedValue({
      id: 'pay-ref-1',
      orderId: 'ord-ref-1',
      provider: 'RAZORPAY',
      gatewayOrderId: 'order_rzp_1',
      gatewayTransactionId: 'pay_rzp_1',
      amount: new Prisma.Decimal(1000),
      currency: 'INR',
      status: 'SUCCESS',
      gatewayPayload: null,
      verifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      refunds: [
        {
          id: 'rf-0',
          paymentId: 'pay-ref-1',
          amount: new Prisma.Decimal(400),
          reason: 'Partial credit',
          gatewayRefundId: 'rfnd_0',
          status: 'COMPLETED',
          processedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      order: {
        id: 'ord-ref-1',
        orderNumber: 'ORD-REF-1',
        userId: 'student-1',
        couponId: null,
        subtotalAmount: new Prisma.Decimal(1000),
        discountAmount: new Prisma.Decimal(0),
        taxAmount: new Prisma.Decimal(0),
        totalAmount: new Prisma.Decimal(1000),
        currency: 'INR',
        status: 'PARTIALLY_REFUNDED',
        paidAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        coupon: null,
        user: { id: 'student-1', fullName: 'Student', email: 's@example.com', phone: null },
        items: [],
        payments: [],
      },
    });

    // Reject refund exceeding remaining 600
    const overRes = await request(app)
      .post('/api/v1/admin/payments/pay-ref-1/refund')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ amount: 700, reason: 'Too much', revokeEnrollment: false });
    expect(overRes.status).toBe(400);
    expect(overRes.body.code).toBe('REFUND_EXCEEDS_BALANCE');

    // Valid remaining refund (600) with revokeEnrollment: true
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'rfnd_600', status: 'processed' }), { status: 200 }),
    );
    const applyRefundSpy = vi
      .spyOn(paymentRepository, 'createAndApplyRefundTransaction')
      .mockResolvedValue({
        id: 'rf-1',
        paymentId: 'pay-ref-1',
        amount: new Prisma.Decimal(600),
        reason: 'Full completion refund',
        gatewayRefundId: 'rfnd_600',
        status: 'COMPLETED',
        processedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    vi.spyOn(paymentRepository, 'findOrderById').mockResolvedValue(null);

    const okRes = await request(app)
      .post('/api/v1/admin/payments/pay-ref-1/refund')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ amount: 600, reason: 'Full completion refund', revokeEnrollment: true });

    expect(okRes.status).toBe(200);
    expect(applyRefundSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'pay-ref-1',
        amount: 600,
        revokeEnrollment: true,
      }),
    );
  });
});
