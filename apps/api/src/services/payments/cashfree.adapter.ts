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

function cashfreeBaseUrl(isLiveMode: boolean): string {
  return isLiveMode ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
}

export class CashfreeAdapter implements PaymentGatewayAdapter {
  readonly provider = 'CASHFREE' as const;
  readonly credentialFields = [
    { key: 'appId', label: 'App ID / Client ID', secret: false, required: true },
    { key: 'secretKey', label: 'Secret Key', secret: true, required: true },
    { key: 'webhookSecret', label: 'Webhook Secret (Optional)', secret: true, required: false },
  ];

  async initiatePayment(input: GatewayInitiateInput): Promise<GatewayInitiateResult> {
    const appId = input.credentials.appId;
    const secretKey = input.credentials.secretKey;
    if (!appId || !secretKey) {
      throw new AppError('Cashfree credentials are not configured.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const res = await fetch(`${cashfreeBaseUrl(input.isLiveMode)}/orders`, {
      method: 'POST',
      headers: {
        'x-client-id': appId,
        'x-client-secret': secretKey,
        'x-api-version': '2023-08-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        order_id: input.orderNumber,
        order_amount: Number(input.amount.toFixed(2)),
        order_currency: input.currency,
        customer_details: {
          customer_id: input.customerEmail.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48),
          customer_name: input.customerName,
          customer_email: input.customerEmail,
          customer_phone: input.customerPhone || '9999999999',
        },
        order_meta: {
          return_url: `${input.frontendBaseUrl}/checkout/status?paymentId=${input.paymentId}`,
          notify_url: `${input.callbackBaseUrl}/api/v1/webhooks/payments/CASHFREE`,
        },
      }),
    });

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || typeof data.order_id !== 'string') {
      throw new AppError(
        `Cashfree initiation failed: ${String(data.message ?? res.statusText)}`,
        502,
        'GATEWAY_INITIATION_FAILED',
      );
    }

    const paymentLink = typeof data.payment_link === 'string' ? data.payment_link : undefined;
    return {
      gatewayOrderId: data.order_id,
      checkoutMode: paymentLink ? 'REDIRECT_URL' : 'SDK_POPUP',
      redirectUrl: paymentLink,
      sdkPayload: {
        paymentSessionId: data.payment_session_id,
        environment: input.isLiveMode ? 'production' : 'sandbox',
      },
      rawResponse: data,
    };
  }

  async verifyClientPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult> {
    const appId = input.credentials.appId;
    const secretKey = input.credentials.secretKey;
    if (!appId || !secretKey) {
      throw new AppError('Cashfree credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const orderRef = input.gatewayOrderId || input.orderNumber;
    const res = await fetch(`${cashfreeBaseUrl(input.isLiveMode)}/orders/${orderRef}`, {
      headers: {
        'x-client-id': appId,
        'x-client-secret': secretKey,
        'x-api-version': '2023-08-01',
      },
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new AppError('Unable to verify Cashfree order.', 502, 'GATEWAY_VERIFY_FAILED');
    }

    const orderStatus = String(data.order_status ?? '');
    const cfOrderId = typeof data.cf_order_id === 'string' ? data.cf_order_id : orderRef;
    const paidAmount = typeof data.order_amount === 'number' ? data.order_amount : undefined;
    const paidCurrency =
      typeof data.order_currency === 'string' ? data.order_currency : input.expectedCurrency;

    if (orderStatus === 'PAID') {
      return {
        verified: true,
        status: 'SUCCESS',
        gatewayTransactionId: cfOrderId,
        paidAmount,
        paidCurrency,
        rawResponse: data,
      };
    }

    return {
      verified: false,
      status: orderStatus === 'EXPIRED' ? 'FAILED' : 'PENDING',
      gatewayTransactionId: cfOrderId,
      rawResponse: data,
    };
  }

  async verifyWebhook(input: GatewayWebhookInput): Promise<GatewayWebhookResult> {
    const secret = input.credentials.webhookSecret || input.credentials.secretKey || '';
    const timestamp = String(input.headers['x-webhook-timestamp'] ?? '');
    const sigHeader = String(input.headers['x-webhook-signature'] ?? '');

    const expected = secret
      ? crypto.createHmac('sha256', secret).update(`${timestamp}${input.rawBody}`).digest('base64')
      : '';
    const signatureValid = Boolean(expected) && expected === sigHeader;

    const eventType = String(input.parsedBody.type ?? 'UNKNOWN');
    const dataObj = (input.parsedBody.data as Record<string, unknown>) ?? {};
    const orderObj = (dataObj.order as Record<string, unknown>) ?? {};
    const paymentObj = (dataObj.payment as Record<string, unknown>) ?? {};

    const gatewayOrderId =
      typeof orderObj.order_id === 'string' ? orderObj.order_id : null;
    const gatewayTransactionId =
      typeof paymentObj.cf_payment_id === 'string' || typeof paymentObj.cf_payment_id === 'number'
        ? String(paymentObj.cf_payment_id)
        : null;

    return {
      signatureValid,
      eventId: `${eventType}:${gatewayTransactionId || gatewayOrderId || timestamp || Date.now()}`,
      eventType,
      status:
        eventType === 'PAYMENT_SUCCESS_WEBHOOK'
          ? 'SUCCESS'
          : eventType === 'PAYMENT_FAILED_WEBHOOK'
            ? 'FAILED'
            : 'IGNORED',
      gatewayOrderId,
      gatewayTransactionId,
      amount:
        typeof paymentObj.payment_amount === 'number' ? paymentObj.payment_amount : undefined,
      currency:
        typeof paymentObj.payment_currency === 'string' ? paymentObj.payment_currency : undefined,
    };
  }

  async initiateRefund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    const appId = input.credentials.appId;
    const secretKey = input.credentials.secretKey;
    if (!appId || !secretKey || !input.gatewayOrderId) {
      throw new AppError('Cashfree credentials or order ID missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const refundId = `cf-rf-${Date.now()}`;
    const res = await fetch(
      `${cashfreeBaseUrl(input.isLiveMode)}/orders/${input.gatewayOrderId}/refunds`,
      {
        method: 'POST',
        headers: {
          'x-client-id': appId,
          'x-client-secret': secretKey,
          'x-api-version': '2023-08-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refund_amount: Number(input.amount.toFixed(2)),
          refund_id: refundId,
          refund_note: input.reason || 'Admin refund',
        }),
      },
    );
    const data = (await res.json()) as Record<string, unknown>;
    return {
      accepted: res.ok,
      status: res.ok ? (data.refund_status === 'SUCCESS' ? 'COMPLETED' : 'PROCESSING') : 'FAILED',
      gatewayRefundId: typeof data.cf_refund_id === 'string' ? data.cf_refund_id : refundId,
      rawResponse: data,
    };
  }
}
