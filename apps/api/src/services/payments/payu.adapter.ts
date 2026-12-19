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

function payuCheckoutUrl(isLiveMode: boolean): string {
  return isLiveMode ? 'https://secure.payu.in/_payment' : 'https://test.payu.in/_payment';
}

function sha512(value: string): string {
  return crypto.createHash('sha512').update(value).digest('hex');
}

export class PayUAdapter implements PaymentGatewayAdapter {
  readonly provider = 'PAYU' as const;
  readonly credentialFields = [
    { key: 'merchantKey', label: 'Merchant Key', secret: false, required: true },
    { key: 'merchantSalt', label: 'Merchant Salt', secret: true, required: true },
  ];

  async initiatePayment(input: GatewayInitiateInput): Promise<GatewayInitiateResult> {
    const key = input.credentials.merchantKey;
    const salt = input.credentials.merchantSalt;
    if (!key || !salt) {
      throw new AppError('PayU credentials are not configured.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const txnid = input.orderNumber;
    const amount = input.amount.toFixed(2);
    const productinfo = input.productTitle.slice(0, 100);
    const firstname = input.customerName.split(' ')[0] || 'Student';
    const email = input.customerEmail;

    // sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
    const hashString = `${key}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|||||||||||${salt}`;
    const hash = sha512(hashString);

    const statusUrl = `${input.callbackBaseUrl}/api/v1/webhooks/payments/payu-return?paymentId=${encodeURIComponent(input.paymentId)}`;

    return {
      gatewayOrderId: txnid,
      checkoutMode: 'FORM_POST',
      formActionUrl: payuCheckoutUrl(input.isLiveMode),
      formFields: {
        key,
        txnid,
        amount,
        productinfo,
        firstname,
        email,
        phone: input.customerPhone || '9999999999',
        surl: statusUrl,
        furl: statusUrl,
        hash,
      },
    };
  }

  async verifyClientPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult> {
    const key = input.credentials.merchantKey;
    const salt = input.credentials.merchantSalt;
    if (!key || !salt) {
      throw new AppError('PayU credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const payload = input.providerPayload;
    const status = String(payload.status ?? '').toLowerCase();
    const txnid = String(payload.txnid ?? input.gatewayOrderId ?? '');
    const amount = String(payload.amount ?? '');
    const productinfo = String(payload.productinfo ?? '');
    const firstname = String(payload.firstname ?? '');
    const email = String(payload.email ?? '');
    const mihpayid = String(payload.mihpayid ?? '');
    const receivedHash = String(payload.hash ?? '');

    if (!status || !txnid || !receivedHash) {
      return { verified: false, status: 'FAILED', gatewayTransactionId: mihpayid || null };
    }

    const reverseHashStr = `${salt}|${status}|||||||||||${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
    const expectedHash = sha512(reverseHashStr);

    if (expectedHash !== receivedHash) {
      return { verified: false, status: 'FAILED', gatewayTransactionId: mihpayid || null };
    }

    return {
      verified: status === 'success',
      status: status === 'success' ? 'SUCCESS' : 'FAILED',
      gatewayTransactionId: mihpayid || txnid,
      paidAmount: Number(amount),
      paidCurrency: 'INR',
      rawResponse: payload,
    };
  }

  async verifyWebhook(input: GatewayWebhookInput): Promise<GatewayWebhookResult> {
    const key = input.credentials.merchantKey || '';
    const salt = input.credentials.merchantSalt || '';
    const p = input.parsedBody;
    const status = String(p.status ?? '').toLowerCase();
    const txnid = String(p.txnid ?? '');
    const amount = String(p.amount ?? '');
    const productinfo = String(p.productinfo ?? '');
    const firstname = String(p.firstname ?? '');
    const email = String(p.email ?? '');
    const mihpayid = String(p.mihpayid ?? '');
    const receivedHash = String(p.hash ?? '');

    const reverseHashStr = `${salt}|${status}|||||||||||${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
    const expectedHash = key && salt ? sha512(reverseHashStr) : '';
    const signatureValid = Boolean(expectedHash) && expectedHash === receivedHash;

    return {
      signatureValid,
      eventId: mihpayid || txnid || String(Date.now()),
      eventType: `payu.${status || 'unknown'}`,
      status: status === 'success' ? 'SUCCESS' : status === 'failure' ? 'FAILED' : 'IGNORED',
      gatewayOrderId: txnid || null,
      gatewayTransactionId: mihpayid || null,
      amount: amount ? Number(amount) : undefined,
      currency: 'INR',
    };
  }

  async initiateRefund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    const key = input.credentials.merchantKey;
    const salt = input.credentials.merchantSalt;
    if (!key || !salt) {
      throw new AppError('PayU credentials missing.', 400, 'GATEWAY_NOT_CONFIGURED');
    }

    const command = 'cancel_refund_transaction';
    const token = `rf-${Date.now()}`;
    const hash = sha512(`${key}|${command}|${input.gatewayTransactionId}|${salt}`);
    const infoUrl = input.isLiveMode
      ? 'https://info.payu.in/merchant/postservice?form=2'
      : 'https://test.payu.in/merchant/postservice?form=2';

    const body = new URLSearchParams({
      key,
      command,
      var1: input.gatewayTransactionId,
      var2: token,
      var3: input.amount.toFixed(2),
      hash,
    });

    const res = await fetch(infoUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = (await res.json()) as Record<string, unknown>;
    const ok = res.ok && Number(data.status) === 1;
    return {
      accepted: ok,
      status: ok ? 'PROCESSING' : 'FAILED',
      gatewayRefundId: typeof data.request_id === 'string' ? data.request_id : token,
      rawResponse: data,
    };
  }
}
