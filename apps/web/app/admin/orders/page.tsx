'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrderSummary, PaymentSummary } from '@lms/shared';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { paymentsService } from '@/services/payments.service';

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Refund drawer state
  const [refundTarget, setRefundTarget] = useState<{
    order: OrderSummary;
    payment: PaymentSummary;
  } | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [revokeEnrollment, setRevokeEnrollment] = useState(true);

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', page, statusFilter, search],
    queryFn: () => paymentsService.listAdminOrders(page, 15, statusFilter, search),
  });

  const reconcileMutation = useMutation({
    mutationFn: (paymentId: string) => paymentsService.reconcilePayment(paymentId),
    onSuccess: (order) => {
      setFeedback({
        type: 'success',
        text: `Reconciled order ${order.orderNumber} (${order.status}).`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Reconciliation failed.',
      });
    },
  });

  const refundMutation = useMutation({
    mutationFn: () => {
      if (!refundTarget) throw new Error('No payment selected.');
      return paymentsService.issueRefund(refundTarget.payment.id, {
        amount: Number(refundAmount),
        reason: refundReason.trim() || undefined,
        revokeEnrollment,
      });
    },
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Refund submitted successfully.' });
      setRefundTarget(null);
      setRefundAmount('');
      setRefundReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Refund failed.',
      });
    },
  });

  const orders = ordersQuery.data?.data ?? [];
  const meta = ordersQuery.data?.meta;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Orders, Payments &amp; Refunds</h1>
          <p className="text-sm text-muted-foreground">
            Audit student transactions, reconcile pending gateway sessions, and process partial or
            full refunds.
          </p>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        {refundTarget ? (
          <Card className="border-amber-500/40">
            <CardHeader>
              <CardTitle>Issue Refund — {refundTarget.order.orderNumber}</CardTitle>
              <CardDescription>
                Gateway: {refundTarget.payment.provider} | Transaction:{' '}
                {refundTarget.payment.gatewayTransactionId}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="rf-amt">Refund Amount ({refundTarget.order.currency})</Label>
                  <Input
                    id="rf-amt"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rf-reason">Reason</Label>
                  <Input
                    id="rf-reason"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Customer request / duplicate order"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={revokeEnrollment}
                  onChange={(e) => setRevokeEnrollment(e.target.checked)}
                />
                <span>Revoke associated Course / Test Series enrollment</span>
              </label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  disabled={refundMutation.isPending || !Number(refundAmount)}
                  onClick={() => refundMutation.mutate()}
                >
                  {refundMutation.isPending ? 'Processing Refund...' : 'Confirm Gateway Refund'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Order Ledger</CardTitle>
              <div className="flex flex-wrap gap-2">
                <Input
                  className="w-56"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Order #, student name or email..."
                />
                <select
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                  <option value="FAILED">FAILED</option>
                  <option value="PARTIALLY_REFUNDED">PARTIALLY_REFUNDED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {ordersQuery.isLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : orders.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No orders found.</p>
            ) : (
              orders.map((order) => {
                const latestPayment = order.payments[0];
                const refundedSoFar =
                  latestPayment?.refunds
                    .filter((r) => r.status === 'COMPLETED' || r.status === 'PROCESSING')
                    .reduce((acc, r) => acc + r.amount, 0) ?? 0;
                const refundableBalance = latestPayment
                  ? Math.max(0, latestPayment.amount - refundedSoFar)
                  : 0;

                return (
                  <div key={order.id} className="space-y-2 rounded-lg border p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {order.orderNumber}{' '}
                          <span className="font-normal text-muted-foreground">
                            — {order.studentName} ({order.studentEmail})
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleString()} |{' '}
                          {order.items.map((i) => i.title).join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">
                          {order.currency} {order.totalAmount.toFixed(2)}
                        </span>
                        <Badge
                          variant={
                            order.status === 'PAID'
                              ? 'success'
                              : order.status === 'PENDING'
                                ? 'warning'
                                : order.status === 'REFUNDED' ||
                                    order.status === 'PARTIALLY_REFUNDED'
                                  ? 'secondary'
                                  : 'outline'
                          }
                          className={
                            order.status === 'FAILED' || order.status === 'CANCELLED'
                              ? 'border-destructive/50 text-destructive'
                              : undefined
                          }
                        >
                          {order.status}
                        </Badge>
                      </div>
                    </div>

                    {latestPayment ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
                        <span>
                          Provider: <strong>{latestPayment.provider}</strong> | Gateway Order:{' '}
                          {latestPayment.gatewayOrderId ?? '—'} | Txn ID:{' '}
                          {latestPayment.gatewayTransactionId ?? '—'}
                        </span>
                        <div className="flex gap-2">
                          {(latestPayment.status === 'PENDING' ||
                            latestPayment.status === 'INITIATED') && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={reconcileMutation.isPending}
                              onClick={() => reconcileMutation.mutate(latestPayment.id)}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Reconcile
                            </Button>
                          )}
                          {latestPayment.status === 'SUCCESS' &&
                            refundableBalance > 0 &&
                            latestPayment.gatewayTransactionId && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRefundTarget({ order, payment: latestPayment });
                                  setRefundAmount(refundableBalance.toFixed(2));
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Issue Refund
                              </Button>
                            )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}

            {meta && meta.totalPages > 1 ? (
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="self-center text-xs text-muted-foreground">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
