import crypto from 'node:crypto';
import { AppError } from '../../middleware/errorHandler.js';
import type {
  GatewayInitiateInput,
  GatewayInitiateResult,
  GatewayRefundInput,
  GatewayRefundResult,
  GatewayVerifyInput,
  GatewayVerifyResult,
  GatewayWebhookInput,
  GatewayWebhookResult,
  PaymentGatewayAdapter,
} from './paymentGateway.interface.js';

function timingSafeEqualHex(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(actualHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class RazorpayAdapter implements PaymentGatewayAdapter {
  readonly provider = 'RAZORPAY' as const;
  readonly credentialFields = [
    { key: 'keyId', label: 'Key ID', secret: false, required: true },
    { key: 'keySecret', label: 'Key Secret', secret: true, required: true },
    { key: 'webhookSecret', label: 'Webhook Secret', secret: true, required: false },
  ];

  async initiatePayment(input: GatewayInitiateInput): Promise<GatewayInitiateResult> {
    const keyId = input.credentials.keyId;
    const keySecret = input.credentials.keySecret;
    if (!keyId || !keySecret) {
      throw new AppError('Razorpay credentials are not configured.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const amountPaise = Math.round(input.amount * 100);
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: input.currency,
        receipt: input.orderNumber,
        notes: {
          orderId: input.orderId,
          paymentId: input.paymentId,
        },
      }),
    });

    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok || typeof data.id !== 'string') {
      throw new AppError(
        `Razorpay order creation failed: ${String((data.error as Record<string, unknown>)?.description ?? response.statusText)}`,
        502,
        'GATEWAY_INITIATION_FAILED',
      );
    }

    return {
      gatewayOrderId: data.id,
      checkoutMode: 'SDK_POPUP',
      sdkPayload: {
        key: keyId,
        order_id: data.id,
        amount: amountPaise,
        currency: input.currency,
        name: input.productTitle,
        prefill: {
          name: input.customerName,
          email: input.customerEmail,
          contact: input.customerPhone,
        },
      },
      rawResponse: data,
    };
  }

  async verifyClientPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult> {
    const keyId = input.credentials.keyId;
    const keySecret = input.credentials.keySecret;
    if (!keyId || !keySecret) {
      throw new AppError('Razorpay credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const razorpayOrderId = String(
      input.providerPayload.razorpay_order_id ?? input.gatewayOrderId ?? '',
    );
    const razorpayPaymentId = String(input.providerPayload.razorpay_payment_id ?? '');
    const razorpaySignature = String(input.providerPayload.razorpay_signature ?? '');

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return { verified: false, status: 'FAILED', gatewayTransactionId: null };
    }

    if (input.gatewayOrderId && razorpayOrderId !== input.gatewayOrderId) {
      return { verified: false, status: 'FAILED', gatewayTransactionId: razorpayPaymentId };
    }

    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (!timingSafeEqualHex(expectedSig, razorpaySignature)) {
      return { verified: false, status: 'FAILED', gatewayTransactionId: razorpayPaymentId };
    }

    // Confirm capture/authorized state & exact amount via Razorpay API
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1/payments/${razorpayPaymentId}`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const paymentData = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new AppError('Unable to verify Razorpay payment status.', 502, 'GATEWAY_VERIFY_FAILED');
    }

    const status = String(paymentData.status ?? '');
    const paidAmount = Number(paymentData.amount ?? 0) / 100;
    const paidCurrency = String(paymentData.currency ?? input.expectedCurrency);

    if (status === 'captured' || status === 'authorized') {
      return {
        verified: true,
        status: 'SUCCESS',
        gatewayTransactionId: razorpayPaymentId,
        paidAmount,
        paidCurrency,
        rawResponse: paymentData,
      };
    }

    return {
      verified: false,
      status: status === 'failed' ? 'FAILED' : 'PENDING',
      gatewayTransactionId: razorpayPaymentId,
      rawResponse: paymentData,
    };
  }

  async verifyWebhook(input: GatewayWebhookInput): Promise<GatewayWebhookResult> {
    const webhookSecret = input.credentials.webhookSecret || input.credentials.keySecret || '';
    const signatureHeader = String(input.headers['x-razorpay-signature'] ?? '');
    const expectedSig = webhookSecret
      ? crypto.createHmac('sha256', webhookSecret).update(input.rawBody).digest('hex')
      : '';

    const signatureValid =
      Boolean(webhookSecret) &&
      Boolean(signatureHeader) &&
      timingSafeEqualHex(expectedSig, signatureHeader);

    const eventType = String(input.parsedBody.event ?? 'unknown');
    const payloadObj = (input.parsedBody.payload as Record<string, unknown>) ?? {};
    const paymentEntity =
      ((payloadObj.payment as Record<string, unknown>)?.entity as Record<string, unknown>) ?? {};
    const orderEntity =
      ((payloadObj.order as Record<string, unknown>)?.entity as Record<string, unknown>) ?? {};

    const gatewayTransactionId =
      typeof paymentEntity.id === 'string' ? paymentEntity.id : null;
    const gatewayOrderId =
      typeof paymentEntity.order_id === 'string'
        ? paymentEntity.order_id
        : typeof orderEntity.id === 'string'
          ? orderEntity.id
          : null;
    const eventId =
      String(input.headers['x-razorpay-event-id'] ?? '') ||
      `${eventType}:${gatewayTransactionId || gatewayOrderId || Date.now()}`;

    const amount =
      typeof paymentEntity.amount === 'number' ? paymentEntity.amount / 100 : undefined;
    const currency =
      typeof paymentEntity.currency === 'string' ? paymentEntity.currency : undefined;

    const status: GatewayWebhookResult['status'] =
      eventType === 'payment.captured' || eventType === 'order.paid'
        ? 'SUCCESS'
        : eventType === 'payment.failed'
          ? 'FAILED'
          : 'IGNORED';

    return {
      signatureValid,
      eventId,
      eventType,
      status,
      gatewayOrderId,
      gatewayTransactionId,
      amount,
      currency,
    };
  }

  async initiateRefund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    const keyId = input.credentials.keyId;
    const keySecret = input.credentials.keySecret;
    if (!keyId || !keySecret) {
      throw new AppError('Razorpay credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${input.gatewayTransactionId}/refund`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(input.amount * 100),
          notes: input.reason ? { reason: input.reason } : undefined,
        }),
      },
    );

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      return { accepted: false, status: 'FAILED', gatewayRefundId: null, rawResponse: data };
    }

    return {
      accepted: true,
      status: data.status === 'processed' ? 'COMPLETED' : 'PROCESSING',
      gatewayRefundId: typeof data.id === 'string' ? data.id : null,
      rawResponse: data,
    };
  }
}
