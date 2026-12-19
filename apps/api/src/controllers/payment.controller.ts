import type { NextFunction, Request, Response } from 'express';
import { paymentGatewayProviderSchema } from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { paymentService } from '../services/payment.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listPublicPaymentGatewaysController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await paymentService.listPublicGateways();
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function listAdminGatewayConfigsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await paymentService.listAdminGatewayConfigs();
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function updateAdminGatewayConfigController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedProvider = paymentGatewayProviderSchema.safeParse(
      String(req.params.provider).toUpperCase(),
    );
    if (!parsedProvider.success) {
      throw new AppError('Unsupported payment gateway provider.', 400, 'INVALID_PROVIDER');
    }

    const updated = await paymentService.updateGatewayConfig(
      parsedProvider.data,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: `${parsedProvider.data} configuration saved.` });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCouponsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.limit ?? req.query.pageSize ?? 20);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const result = await paymentService.listCoupons({ page, pageSize, search });
    sendSuccess(res, result.items, {
      meta: {
        page: result.page,
        limit: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createAdminCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await paymentService.createCoupon(req.body, extractRequestContext(req));
    sendSuccess(res, created, { statusCode: 201, message: 'Coupon created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await paymentService.updateCoupon(
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Coupon updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await paymentService.deleteCoupon(String(req.params.id), extractRequestContext(req));
    sendSuccess(res, { deleted: true }, { message: 'Coupon deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function getCheckoutQuoteController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const productType = String(req.query.productType || '').toUpperCase();
    const productId = String(req.query.productId || '');
    if ((productType !== 'COURSE' && productType !== 'TEST_SERIES') || !productId) {
      throw new AppError('productType and productId are required.', 400, 'INVALID_QUOTE_QUERY');
    }
    const quote = await paymentService.getCheckoutQuote(req.auth.user.id, productType, productId);
    sendSuccess(res, quote);
  } catch (error) {
    next(error);
  }
}

export async function validateCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await paymentService.validateCoupon(req.auth.user.id, req.body);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
}

export async function createOrderController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const order = await paymentService.createOrder(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, order, { statusCode: 201 });
  } catch (error) {
    next(error);
  }
}

export async function initiatePaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const data = await paymentService.initiatePayment(
      req.auth.user.id,
      String(req.params.orderId),
      req.body.provider,
      extractRequestContext(req),
    );
    sendSuccess(res, data, { statusCode: 201 });
  } catch (error) {
    next(error);
  }
}

export async function verifyClientPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const data = await paymentService.verifyClientPayment(
      req.auth.user.id,
      String(req.params.paymentId),
      req.body.providerPayload ?? {},
      extractRequestContext(req),
    );
    sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function recordClientFailureController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const order = await paymentService.recordClientFailure(
      req.auth.user.id,
      String(req.params.paymentId),
      req.body ?? {},
      extractRequestContext(req),
    );
    sendSuccess(res, order);
  } catch (error) {
    next(error);
  }
}

export async function listStudentOrdersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.limit ?? req.query.pageSize ?? 20);
    const status =
      typeof req.query.status === 'string'
        ? (req.query.status as Parameters<typeof paymentService.listStudentOrders>[1]['status'])
        : undefined;
    const result = await paymentService.listStudentOrders(req.auth.user.id, {
      page,
      pageSize,
      status,
    });
    sendSuccess(res, result.items, {
      meta: {
        page: result.page,
        limit: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getStudentOrderController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const order = await paymentService.getStudentOrder(req.auth.user.id, String(req.params.orderId));
    sendSuccess(res, order);
  } catch (error) {
    next(error);
  }
}

export async function listAdminOrdersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.limit ?? req.query.pageSize ?? 20);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const status =
      typeof req.query.status === 'string'
        ? (req.query.status as Parameters<typeof paymentService.listAdminOrders>[0]['status'])
        : undefined;
    const result = await paymentService.listAdminOrders({ page, pageSize, search, status });
    sendSuccess(res, result.items, {
      meta: {
        page: result.page,
        limit: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function issueRefundController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await paymentService.issueRefund(
      String(req.params.paymentId),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, result, { message: 'Refund processed.' });
  } catch (error) {
    next(error);
  }
}

export async function reconcilePaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const order = await paymentService.reconcilePayment(
      String(req.params.paymentId),
      extractRequestContext(req),
    );
    sendSuccess(res, order, { message: 'Payment reconciled.' });
  } catch (error) {
    next(error);
  }
}

export async function handlePaymentWebhookController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsedProvider = paymentGatewayProviderSchema.safeParse(
      String(req.params.provider).toUpperCase(),
    );
    if (!parsedProvider.success) {
      throw new AppError('Unsupported webhook provider.', 400, 'INVALID_PROVIDER');
    }

    const rawBody =
      (req as Request & { rawBody?: Buffer }).rawBody?.toString('utf8') ??
      JSON.stringify(req.body ?? {});
    const parsedBody =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};

    const result = await paymentService.processWebhook(
      parsedProvider.data,
      rawBody,
      parsedBody,
      req.headers as Record<string, string | string[] | undefined>,
    );
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
}
