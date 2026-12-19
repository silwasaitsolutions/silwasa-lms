import type { PaymentGatewayProviderKind } from '@lms/shared';
import { AppError } from '../../middleware/errorHandler.js';
import { CashfreeAdapter } from './cashfree.adapter.js';
import type { PaymentGatewayAdapter } from './paymentGateway.interface.js';
import { PayUAdapter } from './payu.adapter.js';
import { PhonePeAdapter } from './phonepe.adapter.js';
import { RazorpayAdapter } from './razorpay.adapter.js';

const adapters = new Map<PaymentGatewayProviderKind, PaymentGatewayAdapter>([
  ['RAZORPAY', new RazorpayAdapter()],
  ['PHONEPE', new PhonePeAdapter()],
  ['CASHFREE', new CashfreeAdapter()],
  ['PAYU', new PayUAdapter()],
]);

export function getPaymentGatewayAdapter(
  provider: PaymentGatewayProviderKind,
): PaymentGatewayAdapter {
  const adapter = adapters.get(provider);
  if (!adapter) {
    throw new AppError(`Unsupported payment provider: ${provider}`, 400, 'UNSUPPORTED_GATEWAY');
  }
  return adapter;
}

export function listAllGatewayAdapters(): PaymentGatewayAdapter[] {
  return Array.from(adapters.values());
}
