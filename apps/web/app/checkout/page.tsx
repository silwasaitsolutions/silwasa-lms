'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  CouponValidationResult,
  PaymentGatewayProviderKind,
  ProductTypeKind,
} from '@lms/shared';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Tag } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { paymentsService } from '@/services/payments.service';

const GATEWAY_LABELS: Record<PaymentGatewayProviderKind, { title: string; subtitle: string }> = {
  RAZORPAY: {
    title: 'Razorpay',
    subtitle: 'UPI, Cards, NetBanking & Wallets',
  },
  PHONEPE: {
    title: 'PhonePe PG',
    subtitle: 'UPI, QR & PhonePe Wallet',
  },
  CASHFREE: {
    title: 'Cashfree Payments',
    subtitle: 'Cards, UPI, EMI & NetBanking',
  },
  PAYU: {
    title: 'PayU Money',
    subtitle: 'Cards, NetBanking & Wallets',
  },
};

function loadExternalScript(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(false);
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function submitPostForm(actionUrl: string, fields: Record<string, string>) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = actionUrl;
  for (const [k, v] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = k;
    input.value = v;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

function CheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawType = (searchParams.get('type') || '').toUpperCase();
  const productType: ProductTypeKind | null =
    rawType === 'COURSE' || rawType === 'TEST_SERIES' ? rawType : null;
  const productId = searchParams.get('id') || '';

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResult | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<PaymentGatewayProviderKind | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const quoteQuery = useQuery({
    queryKey: ['checkout', 'quote', productType, productId],
    queryFn: () => paymentsService.getCheckoutQuote(productType!, productId),
    enabled: Boolean(productType && productId),
    retry: false,
  });

  const gatewaysQuery = useQuery({
    queryKey: ['public', 'payment-gateways'],
    queryFn: paymentsService.listPublicGateways,
  });

  const activeGateways = gatewaysQuery.data ?? [];
  const chosenProvider =
    selectedGateway && activeGateways.some((g) => g.provider === selectedGateway)
      ? selectedGateway
      : activeGateways[0]?.provider ?? null;

  const couponMutation = useMutation({
    mutationFn: (code: string) =>
      paymentsService.validateCoupon({
        code,
        productType: productType!,
        productId,
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setAppliedCoupon(res);
    },
    onError: (err) => {
      setAppliedCoupon(null);
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Coupon validation failed.');
    },
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      if (!productType || !productId || !chosenProvider) {
        throw new Error('Select a valid product and payment gateway.');
      }
      const order = await paymentsService.createOrder({
        productType,
        productId,
        couponCode: appliedCoupon?.code,
      });
      const init = await paymentsService.initiatePayment(order.id, chosenProvider);
      return init;
    },
    onSuccess: async (init) => {
      setErrorMsg(null);

      if (init.checkoutMode === 'REDIRECT_URL' && init.redirectUrl) {
        window.location.assign(init.redirectUrl);
        return;
      }

      if (init.checkoutMode === 'FORM_POST' && init.formActionUrl && init.formFields) {
        submitPostForm(init.formActionUrl, init.formFields);
        return;
      }

      if (init.provider === 'RAZORPAY' && init.sdkPayload) {
        const loaded = await loadExternalScript('https://checkout.razorpay.com/v1/checkout.js');
        const RazorpayCtor = (
          window as unknown as {
            Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;

        if (!loaded || !RazorpayCtor) {
          setErrorMsg('Unable to load Razorpay checkout script. Check your network connection.');
          return;
        }

        const rzp = new RazorpayCtor({
          ...init.sdkPayload,
          handler: async (response: Record<string, unknown>) => {
            try {
              await paymentsService.verifyClientPayment(init.paymentId, response);
              router.push(`/checkout/status?paymentId=${encodeURIComponent(init.paymentId)}`);
            } catch (err) {
              setErrorMsg(
                err instanceof ApiClientError ? err.message : 'Payment verification failed.',
              );
            }
          },
          modal: {
            ondismiss: async () => {
              await paymentsService
                .recordClientFailure(init.paymentId, { cancelled: true })
                .catch(() => undefined);
              setErrorMsg('Payment was cancelled. You can retry anytime.');
            },
          },
        });
        rzp.open();
        return;
      }

      if (init.provider === 'CASHFREE' && init.sdkPayload?.paymentSessionId) {
        const loaded = await loadExternalScript('https://sdk.cashfree.com/js/v3/cashfree.js');
        const CashfreeFn = (
          window as unknown as {
            Cashfree?: (cfg: { mode: string }) => {
              checkout: (opts: { paymentSessionId: string; redirectTarget: string }) => void;
            };
          }
        ).Cashfree;

        if (!loaded || !CashfreeFn) {
          setErrorMsg('Unable to load Cashfree SDK.');
          return;
        }
        const cashfree = CashfreeFn({
          mode: init.isLiveMode ? 'production' : 'sandbox',
        });
        cashfree.checkout({
          paymentSessionId: String(init.sdkPayload.paymentSessionId),
          redirectTarget: '_self',
        });
        return;
      }

      router.push(`/checkout/status?paymentId=${encodeURIComponent(init.paymentId)}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Could not initiate payment.');
    },
  });

  if (!productType || !productId) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Invalid Checkout Request</CardTitle>
          <CardDescription>Please select a course or test series from the catalog.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button asChild>
            <Link href="/courses">Browse Courses</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/test-series">Browse Test Series</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const quote = quoteQuery.data;
  const displaySubtotal = appliedCoupon?.subtotalAmount ?? quote?.subtotalAmount ?? 0;
  const displayDiscount = appliedCoupon?.discountAmount ?? 0;
  const displayTax = appliedCoupon?.taxAmount ?? quote?.taxAmount ?? 0;
  const displayTotal = appliedCoupon?.totalAmount ?? quote?.totalAmount ?? 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Secure Checkout</h1>
        <p className="text-sm text-muted-foreground">
          All order totals and gateway signatures are verified server-side.
        </p>
      </div>

      {errorMsg ? <Alert variant="destructive">{errorMsg}</Alert> : null}

      {quoteQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : quoteQuery.isError ? (
        <Alert variant="destructive">
          {quoteQuery.error instanceof ApiClientError
            ? quoteQuery.error.message
            : 'Unable to load product checkout quote.'}
        </Alert>
      ) : quote ? (
        <div className="grid gap-6 md:grid-cols-5">
          <div className="space-y-4 md:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CreditCard className="h-5 w-5 text-primary" />
                  Select Payment Gateway
                </CardTitle>
                <CardDescription>Choose an enabled Indian payment provider.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {gatewaysQuery.isLoading ? (
                  <Skeleton className="h-32 w-full" />
                ) : activeGateways.length === 0 ? (
                  <Alert variant="warning">
                    No payment gateways are currently enabled by the administrator.
                  </Alert>
                ) : (
                  activeGateways.map((gw) => {
                    const meta = GATEWAY_LABELS[gw.provider];
                    const selected = chosenProvider === gw.provider;
                    return (
                      <button
                        key={gw.provider}
                        type="button"
                        onClick={() => setSelectedGateway(gw.provider)}
                        className={`flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors ${
                          selected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border hover:bg-muted/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2 font-medium">
                            <span>{meta.title}</span>
                            <Badge variant={gw.isLiveMode ? 'success' : 'secondary'}>
                              {gw.isLiveMode ? 'Live' : 'Sandbox / Test'}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{meta.subtitle}</p>
                        </div>
                        {selected ? (
                          <CheckCircle2 className="h-5 w-5 text-primary" />
                        ) : (
                          <span className="h-4 w-4 rounded-full border" />
                        )}
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Tag className="h-4 w-4 text-primary" />
                  Have a Coupon Code?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Label htmlFor="coupon-code" className="sr-only">
                      Coupon Code
                    </Label>
                    <Input
                      id="coupon-code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code (e.g. SAVE20)"
                      disabled={Boolean(appliedCoupon)}
                    />
                  </div>
                  {appliedCoupon ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                    >
                      Remove
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!couponInput.trim() || couponMutation.isPending}
                      onClick={() => couponMutation.mutate(couponInput.trim())}
                    >
                      {couponMutation.isPending ? 'Checking...' : 'Apply'}
                    </Button>
                  )}
                </div>
                {appliedCoupon ? (
                  <Alert variant="success">
                    Coupon <strong>{appliedCoupon.code}</strong> applied: saved {quote.currency}{' '}
                    {appliedCoupon.discountAmount.toFixed(2)}.
                  </Alert>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-2">
            <Card className="sticky top-6">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
                <CardDescription>
                  {quote.productType === 'COURSE' ? 'Course Purchase' : 'Test Series Purchase'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="font-medium">{quote.title}</p>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>
                      {quote.currency} {displaySubtotal.toFixed(2)}
                    </span>
                  </div>
                  {displayDiscount > 0 ? (
                    <div className="flex justify-between text-emerald-600">
                      <span>Coupon Discount</span>
                      <span>
                        - {quote.currency} {displayDiscount.toFixed(2)}
                      </span>
                    </div>
                  ) : null}
                  {displayTax > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Tax ({quote.taxPercentage}%)
                      </span>
                      <span>
                        {quote.currency} {displayTax.toFixed(2)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t pt-2 text-base font-bold">
                    <span>Total Payable</span>
                    <span>
                      {quote.currency} {displayTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  disabled={!chosenProvider || payMutation.isPending}
                  onClick={() => payMutation.mutate()}
                >
                  <Lock className="h-4 w-4" />
                  {payMutation.isPending
                    ? 'Initiating Payment...'
                    : `Pay ${quote.currency} ${displayTotal.toFixed(2)}`}
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Enrollment activates after server verification
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <StudentShell>
      <Suspense fallback={<Skeleton className="mx-auto h-80 max-w-4xl" />}>
        <CheckoutInner />
      </Suspense>
    </StudentShell>
  );
}
