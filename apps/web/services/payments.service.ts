import type {
  AdminPaymentGatewayConfigSummary,
  CouponSummary,
  CouponValidationResult,
  OrderSummary,
  PaginationMeta,
  PaymentGatewayProviderKind,
  PaymentInitiationResponse,
  ProductTypeKind,
  PublicPaymentGatewaySummary,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

export type CheckoutQuote = {
  productType: ProductTypeKind;
  productId: string;
  title: string;
  subtotalAmount: number;
  discountAmount: number;
  taxPercentage: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
};

export const paymentsService = {
  listPublicGateways: () => apiRequest<PublicPaymentGatewaySummary[]>('/public/payment-gateways'),

  getCheckoutQuote: (productType: ProductTypeKind, productId: string) =>
    apiRequest<CheckoutQuote>(
      `/student/checkout/quote?productType=${encodeURIComponent(productType)}&productId=${encodeURIComponent(productId)}`,
    ),

  validateCoupon: (payload: { code: string; productType: ProductTypeKind; productId: string }) =>
    apiRequest<CouponValidationResult>('/student/checkout/coupons/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createOrder: (payload: {
    productType: ProductTypeKind;
    productId: string;
    couponCode?: string;
  }) =>
    apiRequest<OrderSummary>('/student/checkout/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  initiatePayment: (orderId: string, provider: PaymentGatewayProviderKind) =>
    apiRequest<PaymentInitiationResponse>(`/student/checkout/orders/${orderId}/initiate`, {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),

  verifyClientPayment: (paymentId: string, providerPayload: Record<string, unknown>) =>
    apiRequest<{ verified: boolean; status: string; order: OrderSummary }>(
      `/student/checkout/payments/${paymentId}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ providerPayload }),
      },
    ),

  recordClientFailure: (paymentId: string, payload: Record<string, unknown>) =>
    apiRequest<OrderSummary>(`/student/checkout/payments/${paymentId}/fail`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listStudentOrders: (page = 1, limit = 20) =>
    apiRequestWithMeta<OrderSummary[]>(`/student/orders?page=${page}&limit=${limit}`) as Promise<{
      data: OrderSummary[];
      meta?: PaginationMeta;
    }>,

  getStudentOrder: (orderId: string) => apiRequest<OrderSummary>(`/student/orders/${orderId}`),

  // Admin APIs
  listAdminGateways: () => apiRequest<AdminPaymentGatewayConfigSummary[]>('/admin/payment-gateways'),

  updateAdminGateway: (
    provider: PaymentGatewayProviderKind,
    payload: {
      isEnabled: boolean;
      isLiveMode: boolean;
      displayOrder: number;
      credentials: Record<string, string>;
    },
  ) =>
    apiRequest<AdminPaymentGatewayConfigSummary>(`/admin/payment-gateways/${provider}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listCoupons: (page = 1, limit = 20, search = '') => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search.trim()) qs.set('search', search.trim());
    return apiRequestWithMeta<CouponSummary[]>(`/admin/coupons?${qs.toString()}`);
  },

  createCoupon: (payload: Record<string, unknown>) =>
    apiRequest<CouponSummary>('/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCoupon: (id: string, payload: Record<string, unknown>) =>
    apiRequest<CouponSummary>(`/admin/coupons/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCoupon: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/coupons/${id}`, {
      method: 'DELETE',
    }),

  listAdminOrders: (page = 1, limit = 20, status = '', search = '') => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) qs.set('status', status);
    if (search.trim()) qs.set('search', search.trim());
    return apiRequestWithMeta<OrderSummary[]>(`/admin/orders?${qs.toString()}`);
  },

  issueRefund: (
    paymentId: string,
    payload: { amount: number; reason?: string; revokeEnrollment: boolean },
  ) =>
    apiRequest<{ order: OrderSummary | null }>(`/admin/payments/${paymentId}/refund`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reconcilePayment: (paymentId: string) =>
    apiRequest<OrderSummary>(`/admin/payments/${paymentId}/reconcile`, {
      method: 'POST',
    }),
};
