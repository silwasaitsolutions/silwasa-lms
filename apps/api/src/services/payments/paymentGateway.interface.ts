import type { PaymentGatewayProviderKind } from '@lms/shared';

export type GatewayCredentials = Record<string, string>;

export type GatewayInitiateInput = {
  orderId: string;
  orderNumber: string;
  paymentId: string;
  amount: number;
  currency: string;
  productTitle: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  callbackBaseUrl: string;
  frontendBaseUrl: string;
  credentials: GatewayCredentials;
  isLiveMode: boolean;
};

export type GatewayInitiateResult = {
  gatewayOrderId: string;
  checkoutMode: 'SDK_POPUP' | 'REDIRECT_URL' | 'FORM_POST';
  redirectUrl?: string;
  formActionUrl?: string;
  formFields?: Record<string, string>;
  sdkPayload?: Record<string, unknown>;
  rawResponse?: Record<string, unknown>;
};

export type GatewayVerifyInput = {
  paymentId: string;
  orderNumber: string;
  expectedAmount: number;
  expectedCurrency: string;
  gatewayOrderId: string | null;
  providerPayload: Record<string, unknown>;
  credentials: GatewayCredentials;
  isLiveMode: boolean;
};

export type GatewayVerifyResult = {
  verified: boolean;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  gatewayTransactionId: string | null;
  paidAmount?: number;
  paidCurrency?: string;
  rawResponse?: Record<string, unknown>;
};

export type GatewayWebhookInput = {
  rawBody: string;
  parsedBody: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
  credentials: GatewayCredentials;
  isLiveMode: boolean;
};

export type GatewayWebhookResult = {
  signatureValid: boolean;
  eventId: string;
  eventType: string;
  status: 'SUCCESS' | 'FAILED' | 'IGNORED';
  gatewayOrderId: string | null;
  gatewayTransactionId: string | null;
  amount?: number;
  currency?: string;
};

export type GatewayRefundInput = {
  gatewayTransactionId: string;
  gatewayOrderId: string | null;
  amount: number;
  currency: string;
  reason?: string;
  credentials: GatewayCredentials;
  isLiveMode: boolean;
};

export type GatewayRefundResult = {
  accepted: boolean;
  status: 'COMPLETED' | 'PROCESSING' | 'FAILED';
  gatewayRefundId: string | null;
  rawResponse?: Record<string, unknown>;
};

export interface PaymentGatewayAdapter {
  readonly provider: PaymentGatewayProviderKind;
  readonly credentialFields: ReadonlyArray<{
    key: string;
    label: string;
    secret: boolean;
    required: boolean;
  }>;
  initiatePayment(input: GatewayInitiateInput): Promise<GatewayInitiateResult>;
  verifyClientPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult>;
  verifyWebhook(input: GatewayWebhookInput): Promise<GatewayWebhookResult>;
  initiateRefund(input: GatewayRefundInput): Promise<GatewayRefundResult>;
}
