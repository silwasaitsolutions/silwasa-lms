'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { OrderSummary } from '@lms/shared';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { paymentsService } from '@/services/payments.service';

function CheckoutStatusInner() {
  const searchParams = useSearchParams();
  const paymentId = searchParams.get('paymentId') || '';
  const hasTriggered = useRef(false);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusResult, setStatusResult] = useState<{
    verified: boolean;
    status: string;
    order: OrderSummary;
  } | null>(null);

  const verifyNow = useCallback(async () => {
    if (!paymentId) {
      setLoading(false);
      setErrorMsg('Missing payment reference ID.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload: Record<string, unknown> = {};
      searchParams.forEach((value, key) => {
        if (key !== 'paymentId') {
          payload[key] = value;
        }
      });
      const res = await paymentsService.verifyClientPayment(paymentId, payload);
      setStatusResult(res);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to verify payment.');
    } finally {
      setLoading(false);
    }
  }, [paymentId, searchParams]);

  useEffect(() => {
    if (hasTriggered.current) return;
    hasTriggered.current = true;
    void verifyNow();
  }, [verifyNow]);

  if (loading) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Verifying Payment...</CardTitle>
          <CardDescription>
            Confirming your transaction directly with the payment gateway.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (errorMsg) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <XCircle className="h-5 w-5" />
            Verification Error
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">{errorMsg}</Alert>
          <div className="flex gap-3">
            <Button onClick={() => void verifyNow()}>
              <RefreshCw className="h-4 w-4" />
              Retry Verification
            </Button>
            <Button asChild variant="outline">
              <Link href="/student/orders">My Orders</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!statusResult) return null;
  const { verified, status, order } = statusResult;
  const firstItem = order.items[0];

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {verified ? (
              <>
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                Payment Confirmed
              </>
            ) : status === 'PENDING' ? (
              <>
                <Clock className="h-6 w-6 text-amber-500" />
                Payment Pending
              </>
            ) : (
              <>
                <XCircle className="h-6 w-6 text-destructive" />
                Payment Not Completed
              </>
            )}
          </CardTitle>
          <Badge
            variant={verified ? 'success' : status === 'PENDING' ? 'warning' : 'outline'}
            className={
              !verified && status !== 'PENDING'
                ? 'border-destructive/50 text-destructive'
                : undefined
            }
          >
            {order.status}
          </Badge>
        </div>
        <CardDescription>Order Number: {order.orderNumber}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5 rounded-lg border p-4 text-sm">
          <p className="font-medium">{firstItem?.title ?? 'Order Item'}</p>
          <div className="flex justify-between text-muted-foreground">
            <span>Total Paid</span>
            <span className="font-semibold text-foreground">
              {order.currency} {order.totalAmount.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {verified ? (
            <>
              <Button asChild>
                <Link
                  href={
                    firstItem?.productType === 'TEST_SERIES'
                      ? '/student/exams'
                      : '/student/courses'
                  }
                >
                  {firstItem?.productType === 'TEST_SERIES'
                    ? 'Go to My Exams & Test Series'
                    : 'Start Learning Now'}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/student/orders">View Receipt &amp; Orders</Link>
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => void verifyNow()}>
                <RefreshCw className="h-4 w-4" />
                Check Status Again
              </Button>
              {firstItem ? (
                <Button asChild variant="outline">
                  <Link
                    href={`/checkout?type=${firstItem.productType}&id=${encodeURIComponent(
                      firstItem.productId,
                    )}`}
                  >
                    Try Payment Again
                  </Link>
                </Button>
              ) : null}
              <Button asChild variant="ghost">
                <Link href="/student/orders">My Orders</Link>
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function CheckoutStatusPage() {
  return (
    <StudentShell>
      <Suspense fallback={<Skeleton className="mx-auto h-64 max-w-xl" />}>
        <CheckoutStatusInner />
      </Suspense>
    </StudentShell>
  );
}
