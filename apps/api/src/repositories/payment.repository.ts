import { Prisma } from '@prisma/client';
import type {
  OrderStatusKind,
  PaymentGatewayProviderKind,
  PaymentStatusKind,
  RefundStatusKind,
} from '@lms/shared';
import { prisma } from '../config/database.js';

export class PaymentRepository {
  async findGatewayConfig(provider: PaymentGatewayProviderKind) {
    return prisma.paymentGatewayConfig.findUnique({ where: { provider } });
  }

  async listGatewayConfigs() {
    return prisma.paymentGatewayConfig.findMany({
      orderBy: [{ displayOrder: 'asc' }, { provider: 'asc' }],
    });
  }

  async listEnabledGatewayConfigs() {
    return prisma.paymentGatewayConfig.findMany({
      where: { isEnabled: true },
      orderBy: [{ displayOrder: 'asc' }, { provider: 'asc' }],
    });
  }

  async upsertGatewayConfig(
    provider: PaymentGatewayProviderKind,
    data: {
      isEnabled: boolean;
      isLiveMode: boolean;
      displayOrder: number;
      encryptedCredentials: string;
    },
  ) {
    return prisma.paymentGatewayConfig.upsert({
      where: { provider },
      create: {
        provider,
        isEnabled: data.isEnabled,
        isLiveMode: data.isLiveMode,
        displayOrder: data.displayOrder,
        encryptedCredentials: data.encryptedCredentials,
      },
      update: {
        isEnabled: data.isEnabled,
        isLiveMode: data.isLiveMode,
        displayOrder: data.displayOrder,
        encryptedCredentials: data.encryptedCredentials,
      },
    });
  }

  async findCouponById(id: string) {
    return prisma.coupon.findUnique({ where: { id } });
  }

  async findCouponByCode(code: string) {
    return prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
  }

  async listCoupons(params: { page: number; pageSize: number; search?: string }) {
    const where: Prisma.CouponWhereInput = params.search
      ? { code: { contains: params.search.toUpperCase() } }
      : {};

    const [items, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      prisma.coupon.count({ where }),
    ]);

    return { items, total };
  }

  async createCoupon(data: Prisma.CouponCreateInput) {
    return prisma.coupon.create({ data });
  }

  async updateCoupon(id: string, data: Prisma.CouponUpdateInput) {
    return prisma.coupon.update({ where: { id }, data });
  }

  async deleteCoupon(id: string) {
    return prisma.coupon.delete({ where: { id } });
  }

  async countStudentCouponUsage(couponId: string, userId: string) {
    return prisma.couponUsage.count({ where: { couponId, userId } });
  }

  async findUserForCheckout(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, phone: true, status: true },
    });
  }

  async findCourseForCheckout(courseId: string) {
    return prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: {
        id: true,
        title: true,
        slug: true,
        categoryId: true,
        pricingType: true,
        regularPrice: true,
        salePrice: true,
        taxPercentage: true,
        currency: true,
        validityDays: true,
        status: true,
      },
    });
  }

  async findTestSeriesForCheckout(testSeriesId: string) {
    return prisma.testSeries.findFirst({
      where: { id: testSeriesId, deletedAt: null },
      select: {
        id: true,
        title: true,
        slug: true,
        categoryId: true,
        pricingType: true,
        regularPrice: true,
        salePrice: true,
        currency: true,
        validityDays: true,
        status: true,
      },
    });
  }

  async findActiveCourseEnrollment(userId: string, courseId: string) {
    return prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
  }

  async findActiveTestSeriesEnrollment(userId: string, testSeriesId: string) {
    return prisma.testSeriesEnrollment.findUnique({
      where: { userId_testSeriesId: { userId, testSeriesId } },
    });
  }

  async createOrderWithItem(data: {
    orderNumber: string;
    userId: string;
    couponId: string | null;
    subtotalAmount: number;
    discountAmount: number;
    taxAmount: number;
    totalAmount: number;
    currency: string;
    item: {
      productType: 'COURSE' | 'TEST_SERIES';
      productId: string;
      title: string;
      unitPrice: number;
      taxAmount: number;
      totalPrice: number;
    };
  }) {
    return prisma.order.create({
      data: {
        orderNumber: data.orderNumber,
        userId: data.userId,
        couponId: data.couponId,
        subtotalAmount: new Prisma.Decimal(data.subtotalAmount.toFixed(2)),
        discountAmount: new Prisma.Decimal(data.discountAmount.toFixed(2)),
        taxAmount: new Prisma.Decimal(data.taxAmount.toFixed(2)),
        totalAmount: new Prisma.Decimal(data.totalAmount.toFixed(2)),
        currency: data.currency,
        status: 'PENDING',
        items: {
          create: {
            productType: data.item.productType,
            productId: data.item.productId,
            title: data.item.title,
            unitPrice: new Prisma.Decimal(data.item.unitPrice.toFixed(2)),
            taxAmount: new Prisma.Decimal(data.item.taxAmount.toFixed(2)),
            totalPrice: new Prisma.Decimal(data.item.totalPrice.toFixed(2)),
          },
        },
      },
      include: {
        coupon: { select: { code: true } },
        user: { select: { fullName: true, email: true } },
        items: true,
        payments: {
          orderBy: { createdAt: 'desc' },
          include: { refunds: { orderBy: { createdAt: 'desc' } } },
        },
      },
    });
  }

  async findOrderById(orderId: string) {
    return prisma.order.findUnique({
      where: { id: orderId },
      include: {
        coupon: { select: { code: true } },
        user: { select: { fullName: true, email: true, phone: true } },
        items: true,
        payments: {
          orderBy: { createdAt: 'desc' },
          include: { refunds: { orderBy: { createdAt: 'desc' } } },
        },
      },
    });
  }

  async listStudentOrders(
    userId: string,
    params: { page: number; pageSize: number; status?: OrderStatusKind },
  ) {
    const where: Prisma.OrderWhereInput = {
      userId,
      ...(params.status ? { status: params.status } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          coupon: { select: { code: true } },
          items: true,
          payments: {
            orderBy: { createdAt: 'desc' },
            include: { refunds: { orderBy: { createdAt: 'desc' } } },
          },
        },
      }),
      prisma.order.count({ where }),
    ]);

    return { items, total };
  }

  async listAdminOrders(params: {
    page: number;
    pageSize: number;
    search?: string;
    status?: OrderStatusKind;
  }) {
    const where: Prisma.OrderWhereInput = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.search
        ? {
            OR: [
              { orderNumber: { contains: params.search } },
              { user: { fullName: { contains: params.search } } },
              { user: { email: { contains: params.search } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          coupon: { select: { code: true } },
          user: { select: { fullName: true, email: true } },
          items: true,
          payments: {
            orderBy: { createdAt: 'desc' },
            include: { refunds: { orderBy: { createdAt: 'desc' } } },
          },
        },
      }),
      prisma.order.count({ where }),
    ]);

    return { items, total };
  }

  async createPayment(data: {
    orderId: string;
    provider: PaymentGatewayProviderKind;
    amount: number;
    currency: string;
    status: PaymentStatusKind;
  }) {
    return prisma.payment.create({
      data: {
        orderId: data.orderId,
        provider: data.provider,
        amount: new Prisma.Decimal(data.amount.toFixed(2)),
        currency: data.currency,
        status: data.status,
      },
      include: { refunds: true },
    });
  }

  async findPaymentById(paymentId: string) {
    return prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        refunds: { orderBy: { createdAt: 'desc' } },
        order: {
          include: {
            coupon: { select: { code: true } },
            user: { select: { id: true, fullName: true, email: true, phone: true } },
            items: true,
            payments: {
              orderBy: { createdAt: 'desc' },
              include: { refunds: { orderBy: { createdAt: 'desc' } } },
            },
          },
        },
      },
    });
  }

  async findPaymentByGatewayOrderId(
    provider: PaymentGatewayProviderKind,
    gatewayOrderId: string,
  ) {
    return prisma.payment.findFirst({
      where: { provider, gatewayOrderId },
      orderBy: { createdAt: 'desc' },
      include: {
        refunds: { orderBy: { createdAt: 'desc' } },
        order: {
          include: {
            coupon: { select: { code: true } },
            user: { select: { id: true, fullName: true, email: true, phone: true } },
            items: true,
          },
        },
      },
    });
  }

  async updatePaymentFields(
    paymentId: string,
    data: {
      gatewayOrderId?: string | null;
      gatewayTransactionId?: string | null;
      status?: PaymentStatusKind;
      gatewayPayload?: Prisma.InputJsonValue;
      verifiedAt?: Date | null;
    },
  ) {
    return prisma.payment.update({
      where: { id: paymentId },
      data,
    });
  }

  async markPaymentAndOrderFailed(
    paymentId: string,
    orderId: string,
    gatewayPayload?: Prisma.InputJsonValue,
    status: 'FAILED' | 'CANCELLED' = 'FAILED',
  ) {
    return prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findUnique({ where: { id: orderId } });
      if (existingOrder?.status === 'PAID') {
        return;
      }
      await tx.payment.update({
        where: { id: paymentId },
        data: {
          status,
          ...(gatewayPayload !== undefined ? { gatewayPayload } : {}),
        },
      });
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: status === 'CANCELLED' ? 'CANCELLED' : 'FAILED',
        },
      });
    });
  }

  async fulfillVerifiedPaymentTransaction(params: {
    paymentId: string;
    gatewayTransactionId: string | null;
    gatewayPayload?: Prisma.InputJsonValue;
  }) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: params.paymentId },
        include: {
          order: {
            include: {
              items: true,
              coupon: { select: { code: true } },
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
        },
      });

      if (!payment) {
        return null;
      }

      if (payment.status === 'SUCCESS' && payment.order.status === 'PAID') {
        return { alreadyFulfilled: true, payment, order: payment.order };
      }

      const now = new Date();
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'SUCCESS',
          gatewayTransactionId: params.gatewayTransactionId ?? payment.gatewayTransactionId,
          ...(params.gatewayPayload !== undefined ? { gatewayPayload: params.gatewayPayload } : {}),
          verifiedAt: now,
        },
      });

      const updatedOrder = await tx.order.update({
        where: { id: payment.orderId },
        data: {
          status: 'PAID',
          paidAt: now,
        },
        include: {
          items: true,
          coupon: { select: { code: true } },
          user: { select: { id: true, fullName: true, email: true } },
        },
      });

      if (updatedOrder.couponId) {
        const existingUsage = await tx.couponUsage.findUnique({
          where: {
            couponId_orderId: {
              couponId: updatedOrder.couponId,
              orderId: updatedOrder.id,
            },
          },
        });
        if (!existingUsage) {
          await tx.couponUsage.create({
            data: {
              couponId: updatedOrder.couponId,
              userId: updatedOrder.userId,
              orderId: updatedOrder.id,
            },
          });
          await tx.coupon.update({
            where: { id: updatedOrder.couponId },
            data: { usedCount: { increment: 1 } },
          });
        }
      }

      for (const item of updatedOrder.items) {
        if (item.productType === 'COURSE') {
          const course = await tx.course.findUnique({
            where: { id: item.productId },
            select: { validityDays: true },
          });
          const expiresAt = course?.validityDays
            ? new Date(now.getTime() + course.validityDays * 86_400_000)
            : null;
          await tx.courseEnrollment.upsert({
            where: {
              userId_courseId: { userId: updatedOrder.userId, courseId: item.productId },
            },
            create: {
              userId: updatedOrder.userId,
              courseId: item.productId,
              orderId: updatedOrder.id,
              status: 'ACTIVE',
              enrolledAt: now,
              expiresAt,
            },
            update: {
              orderId: updatedOrder.id,
              status: 'ACTIVE',
              enrolledAt: now,
              expiresAt,
            },
          });
        } else if (item.productType === 'TEST_SERIES') {
          const ts = await tx.testSeries.findUnique({
            where: { id: item.productId },
            select: { validityDays: true },
          });
          const expiresAt = ts?.validityDays
            ? new Date(now.getTime() + ts.validityDays * 86_400_000)
            : null;
          await tx.testSeriesEnrollment.upsert({
            where: {
              userId_testSeriesId: {
                userId: updatedOrder.userId,
                testSeriesId: item.productId,
              },
            },
            create: {
              userId: updatedOrder.userId,
              testSeriesId: item.productId,
              orderId: updatedOrder.id,
              status: 'ACTIVE',
              enrolledAt: now,
              expiresAt,
            },
            update: {
              orderId: updatedOrder.id,
              status: 'ACTIVE',
              enrolledAt: now,
              expiresAt,
            },
          });
        }
      }

      return { alreadyFulfilled: false, payment: updatedPayment, order: updatedOrder };
    });
  }

  async findWebhookEvent(provider: PaymentGatewayProviderKind, eventId: string) {
    return prisma.paymentWebhookEvent.findUnique({
      where: { provider_eventId: { provider, eventId } },
    });
  }

  async upsertWebhookEvent(data: {
    provider: PaymentGatewayProviderKind;
    eventId: string;
    eventType: string;
    signatureValid: boolean;
    payload: Prisma.InputJsonValue;
    processedAt?: Date | null;
  }) {
    return prisma.paymentWebhookEvent.upsert({
      where: { provider_eventId: { provider: data.provider, eventId: data.eventId } },
      create: {
        provider: data.provider,
        eventId: data.eventId,
        eventType: data.eventType,
        signatureValid: data.signatureValid,
        payload: data.payload,
        processedAt: data.processedAt ?? null,
      },
      update: {
        eventType: data.eventType,
        signatureValid: data.signatureValid,
        payload: data.payload,
        ...(data.processedAt !== undefined ? { processedAt: data.processedAt } : {}),
      },
    });
  }

  async markWebhookProcessed(provider: PaymentGatewayProviderKind, eventId: string) {
    return prisma.paymentWebhookEvent.update({
      where: { provider_eventId: { provider, eventId } },
      data: { processedAt: new Date() },
    });
  }

  async createAndApplyRefundTransaction(params: {
    paymentId: string;
    amount: number;
    reason: string | null;
    gatewayRefundId: string | null;
    status: RefundStatusKind;
    revokeEnrollment: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: params.paymentId },
        include: {
          refunds: true,
          order: { include: { items: true } },
        },
      });
      if (!payment) return null;

      const existingRefunded = payment.refunds
        .filter((r) => r.status === 'COMPLETED' || r.status === 'PROCESSING')
        .reduce((sum, r) => sum + Number(r.amount), 0);

      const now = new Date();
      const refund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          amount: new Prisma.Decimal(params.amount.toFixed(2)),
          reason: params.reason,
          gatewayRefundId: params.gatewayRefundId,
          status: params.status,
          processedAt: params.status === 'COMPLETED' ? now : null,
        },
      });

      if (params.status === 'COMPLETED' || params.status === 'PROCESSING') {
        const totalAfterRefund = existingRefunded + params.amount;
        const isFullRefund = totalAfterRefund + 0.001 >= Number(payment.amount);

        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: isFullRefund ? 'REFUNDED' : payment.status,
          },
        });

        await tx.order.update({
          where: { id: payment.orderId },
          data: {
            status: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          },
        });

        if (params.revokeEnrollment) {
          for (const item of payment.order.items) {
            if (item.productType === 'COURSE') {
              await tx.courseEnrollment.updateMany({
                where: {
                  userId: payment.order.userId,
                  courseId: item.productId,
                  orderId: payment.orderId,
                },
                data: { status: 'REVOKED' },
              });
            } else if (item.productType === 'TEST_SERIES') {
              await tx.testSeriesEnrollment.updateMany({
                where: {
                  userId: payment.order.userId,
                  testSeriesId: item.productId,
                  orderId: payment.orderId,
                },
                data: { status: 'REVOKED' },
              });
            }
          }
        }
      }

      return refund;
    });
  }

  async createNotification(data: {
    userId: string;
    title: string;
    message: string;
    type: string;
    linkUrl?: string;
  }) {
    return prisma.notification.create({ data });
  }
}

export const paymentRepository = new PaymentRepository();
