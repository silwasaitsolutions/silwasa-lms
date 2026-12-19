import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import AdminPaymentGatewaysPage from '@/app/admin/payment-gateways/page';
import CheckoutPage from '@/app/checkout/page';
import { AppProviders } from '@/components/providers/AppProviders';
import { paymentsService } from '@/services/payments.service';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams('type=COURSE&id=course-1'),
  usePathname: () => '/checkout',
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    data: {
      id: 'user-1',
      fullName: 'Test Admin Student',
      email: 'user@example.com',
      roles: [ROLE_CODES.SUPER_ADMIN],
      permissions: Object.values(PERMISSIONS),
    },
    isLoading: false,
  }),
  useLogout: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('Phase 6 Checkout & Payment Gateway UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders checkout order summary, coupon input, and enabled gateways', async () => {
    vi.spyOn(paymentsService, 'getCheckoutQuote').mockResolvedValue({
      productType: 'COURSE',
      productId: 'course-1',
      title: 'Physics Complete Mastery',
      subtotalAmount: 1499,
      discountAmount: 0,
      taxPercentage: 18,
      taxAmount: 269.82,
      totalAmount: 1768.82,
      currency: 'INR',
    });
    vi.spyOn(paymentsService, 'listPublicGateways').mockResolvedValue([
      { provider: 'RAZORPAY', isLiveMode: false, displayOrder: 1 },
      { provider: 'PHONEPE', isLiveMode: false, displayOrder: 2 },
    ]);

    render(
      <AppProviders>
        <CheckoutPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('Physics Complete Mastery')).toBeInTheDocument();
    });
    expect(screen.getByText('Razorpay')).toBeInTheDocument();
    expect(screen.getByText('PhonePe PG')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Enter coupon code/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pay INR 1768\.82/i })).toBeInTheDocument();
  });

  it('switches admin gateway fields cleanly per selected provider', async () => {
    vi.spyOn(paymentsService, 'listAdminGateways').mockResolvedValue([
      {
        provider: 'RAZORPAY',
        isEnabled: true,
        isLiveMode: false,
        displayOrder: 1,
        updatedAt: null,
        credentialsPreview: { keyId: 'rzp_test_1', keySecret: true, webhookSecret: false },
      },
      {
        provider: 'PHONEPE',
        isEnabled: false,
        isLiveMode: false,
        displayOrder: 2,
        updatedAt: null,
        credentialsPreview: { merchantId: '', saltKey: false, saltIndex: '1' },
      },
    ]);

    render(
      <AppProviders>
        <AdminPaymentGatewaysPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('Razorpay Configuration')).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Key ID/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Salt Key/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /PhonePe PG/i }));
    await waitFor(() => {
      expect(screen.getByText('PhonePe PG Configuration')).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Merchant ID/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Salt Key/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Key ID \*/i)).not.toBeInTheDocument();
  });
});
