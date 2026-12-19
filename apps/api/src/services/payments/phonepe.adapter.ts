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

function phonePeBaseUrl(isLiveMode: boolean): string {
  return isLiveMode
    ? 'https://api.phonepe.com/apis/hermes'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox';
}

function buildXVerify(payload: string, saltKey: string, saltIndex: string): string {
  const hash = crypto.createHash('sha256').update(`${payload}${saltKey}`).digest('hex');
  return `${hash}###${saltIndex}`;
}

export class PhonePeAdapter implements PaymentGatewayAdapter {
  readonly provider = 'PHONEPE' as const;
  readonly credentialFields = [
    { key: 'merchantId', label: 'Merchant ID', secret: false, required: true },
    { key: 'saltKey', label: 'Salt Key', secret: true, required: true },
    { key: 'saltIndex', label: 'Salt Index', secret: false, required: false },
    { key: 'clientId', label: 'Client ID (v2 Optional)', secret: false, required: false },
    { key: 'clientSecret', label: 'Client Secret (v2 Optional)', secret: true, required: false },
  ];

  async initiatePayment(input: GatewayInitiateInput): Promise<GatewayInitiateResult> {
    const merchantId = input.credentials.merchantId;
    const saltKey = input.credentials.saltKey;
    const saltIndex = input.credentials.saltIndex || '1';
    if (!merchantId || !saltKey) {
      throw new AppError('PhonePe credentials are not configured.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const merchantTransactionId = input.orderNumber;
    const payload = {
      merchantId,
      merchantTransactionId,
      merchantUserId: input.customerEmail.slice(0, 36),
      amount: Math.round(input.amount * 100),
      redirectUrl: `${input.frontendBaseUrl}/checkout/status?paymentId=${input.paymentId}`,
      redirectMode: 'REDIRECT',
      callbackUrl: `${input.callbackBaseUrl}/api/v1/webhooks/payments/PHONEPE`,
      paymentInstrument: { type: 'PAY_PAGE' },
    };

    const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
    const xVerify = buildXVerify(`${base64Payload}/pg/v1/pay`, saltKey, saltIndex);

    const res = await fetch(`${phonePeBaseUrl(input.isLiveMode)}/pg/v1/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': xVerify,
      },
      body: JSON.stringify({ request: base64Payload }),
    });

    const data = (await res.json()) as Record<string, unknown>;
    const redirectUrl = (
      ((data.data as Record<string, unknown>)?.instrumentResponse as Record<string, unknown>)
        ?.redirectInfo as Record<string, unknown>
    )?.url;

    if (!res.ok || data.success !== true || typeof redirectUrl !== 'string') {
      throw new AppError(
        `PhonePe initiation failed: ${String(data.message ?? res.statusText)}`,
        502,
        'GATEWAY_INITIATION_FAILED',
      );
    }

    return {
      gatewayOrderId: merchantTransactionId,
      checkoutMode: 'REDIRECT_URL',
      redirectUrl,
      rawResponse: data,
    };
  }

  async verifyClientPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult> {
    const merchantId = input.credentials.merchantId;
    const saltKey = input.credentials.saltKey;
    const saltIndex = input.credentials.saltIndex || '1';
    if (!merchantId || !saltKey) {
      throw new AppError('PhonePe credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const txnId = input.gatewayOrderId || input.orderNumber;
    const path = `/pg/v1/status/${merchantId}/${txnId}`;
    const xVerify = buildXVerify(path, saltKey, saltIndex);

    const res = await fetch(`${phonePeBaseUrl(input.isLiveMode)}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': xVerify,
        'X-MERCHANT-ID': merchantId,
      },
    });

    const data = (await res.json()) as Record<string, unknown>;
    const inner = (data.data as Record<string, unknown>) ?? {};
    const txRef = typeof inner.transactionId === 'string' ? inner.transactionId : null;
    const paidAmount = typeof inner.amount === 'number' ? inner.amount / 100 : undefined;

    if (res.ok && data.code === 'PAYMENT_SUCCESS') {
      return {
        verified: true,
        status: 'SUCCESS',
        gatewayTransactionId: txRef,
        paidAmount,
        paidCurrency: 'INR',
        rawResponse: data,
      };
    }

    return {
      verified: false,
      status: data.code === 'PAYMENT_PENDING' ? 'PENDING' : 'FAILED',
      gatewayTransactionId: txRef,
      rawResponse: data,
    };
  }

  async verifyWebhook(input: GatewayWebhookInput): Promise<GatewayWebhookResult> {
    const saltKey = input.credentials.saltKey || '';
    const saltIndex = input.credentials.saltIndex || '1';
    const base64Response = String(input.parsedBody.response ?? '');
    const xVerifyHeader = String(input.headers['x-verify'] ?? '');

    const expectedVerify =
      saltKey && base64Response ? buildXVerify(base64Response, saltKey, saltIndex) : '';
    const signatureValid = Boolean(expectedVerify) && expectedVerify === xVerifyHeader;

    let decoded: Record<string, unknown> = {};
    if (base64Response) {
      try {
        decoded = JSON.parse(Buffer.from(base64Response, 'base64').toString('utf8')) as Record<
          string,
          unknown
        >;
      } catch {
        decoded = {};
      }
    }

    const inner = (decoded.data as Record<string, unknown>) ?? {};
    const gatewayOrderId =
      typeof inner.merchantTransactionId === 'string' ? inner.merchantTransactionId : null;
    const gatewayTransactionId =
      typeof inner.transactionId === 'string' ? inner.transactionId : null;
    const code = String(decoded.code ?? '');

    return {
      signatureValid,
      eventId: gatewayTransactionId || gatewayOrderId || String(Date.now()),
      eventType: code || 'PHONEPE_CALLBACK',
      status: code === 'PAYMENT_SUCCESS' ? 'SUCCESS' : code === 'PAYMENT_ERROR' ? 'FAILED' : 'IGNORED',
      gatewayOrderId,
      gatewayTransactionId,
      amount: typeof inner.amount === 'number' ? inner.amount / 100 : undefined,
      currency: 'INR',
    };
  }

  async initiateRefund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    const merchantId = input.credentials.merchantId;
    const saltKey = input.credentials.saltKey;
    const saltIndex = input.credentials.saltIndex || '1';
    if (!merchantId || !saltKey) {
      throw new AppError('PhonePe credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const refundTxnId = `RF-${Date.now()}`;
    const payload = {
      merchantId,
      merchantUserId: merchantId,
      originalTransactionId: input.gatewayOrderId || input.gatewayTransactionId,
      merchantTransactionId: refundTxnId,
      amount: Math.round(input.amount * 100),
    };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
    const xVerify = buildXVerify(`${base64}/pg/v1/refund`, saltKey, saltIndex);

    const res = await fetch(`${phonePeBaseUrl(input.isLiveMode)}/pg/v1/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-VERIFY': xVerify },
      body: JSON.stringify({ request: base64 }),
    });
    const data = (await res.json()) as Record<string, unknown>;

    return {
      accepted: res.ok && data.success === true,
      status: res.ok && data.success === true ? 'PROCESSING' : 'FAILED',
      gatewayRefundId: refundTxnId,
      rawResponse: data,
    };
  }
}
