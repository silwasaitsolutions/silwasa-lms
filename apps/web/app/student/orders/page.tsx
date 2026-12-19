'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { paymentsService } from '@/services/payments.service';

export default function StudentOrdersPage() {
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ['student', 'orders', page],
    queryFn: () => paymentsService.listStudentOrders(page, 10),
  });

  const orders = ordersQuery.data?.data ?? [];
  const meta = ordersQuery.data?.meta;

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">My Orders &amp; Payment History</h1>
            <p className="text-sm text-muted-foreground">
              Track your course &amp; test series transactions and refund statuses.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/courses">Explore More Courses</Link>
          </Button>
        </div>

        {ordersQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : ordersQuery.isError ? (
          <Alert variant="destructive">Failed to load your order history.</Alert>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <Receipt className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">No paid orders yet</p>
              <p className="text-sm text-muted-foreground">
                Enroll in a paid course or test series to see receipts here.
              </p>
              <Button asChild size="sm">
                <Link href="/courses">Browse Courses</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const latestPayment = order.payments[0];
              return (
                <Card key={order.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{order.orderNumber}</CardTitle>
                        <CardDescription>
                          Placed on {new Date(order.createdAt).toLocaleString()}
                        </CardDescription>
                      </div>
                      <Badge
                        variant={
                          order.status === 'PAID'
                            ? 'success'
                            : order.status === 'PENDING'
                              ? 'warning'
                              : order.status === 'REFUNDED' || order.status === 'PARTIALLY_REFUNDED'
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
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                      >
                        <div>
                          <p className="font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.productType === 'COURSE' ? 'Course' : 'Test Series'}
                          </p>
                        </div>
                        <span className="font-medium">
                          {order.currency} {item.totalPrice.toFixed(2)}
                        </span>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                      <div className="flex flex-wrap gap-4">
                        {order.couponCode ? <span>Coupon: {order.couponCode}</span> : null}
                        {order.discountAmount > 0 ? (
                          <span>
                            Discount: -{order.currency} {order.discountAmount.toFixed(2)}
                          </span>
                        ) : null}
                        {latestPayment ? (
                          <span>
                            Gateway: {latestPayment.provider}
                            {latestPayment.gatewayTransactionId
                              ? ` (${latestPayment.gatewayTransactionId})`
                              : ''}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        Total: {order.currency} {order.totalAmount.toFixed(2)}
                      </span>
                    </div>

                    {latestPayment?.refunds.length ? (
                      <div className="space-y-1 rounded-md bg-muted/50 p-2.5 text-xs">
                        {latestPayment.refunds.map((rf) => (
                          <div key={rf.id} className="flex justify-between">
                            <span>
                              Refund ({rf.status}) {rf.reason ? `— ${rf.reason}` : ''}
                            </span>
                            <span>
                              {order.currency} {rf.amount.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}

            {meta && meta.totalPages > 1 ? (
              <div className="flex items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground">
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
          </div>
        )}
      </div>
    </StudentShell>
  );
}
