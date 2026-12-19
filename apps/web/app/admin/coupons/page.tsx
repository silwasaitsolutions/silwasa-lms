'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CouponSummary, DiscountTypeKind } from '@lms/shared';
import { Plus, Trash2 } from 'lucide-react';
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

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<DiscountTypeKind>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderAmount, setMinOrderAmount] = useState('');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [perStudentLimit, setPerStudentLimit] = useState('1');
  const [applicableScope, setApplicableScope] = useState('SITE_WIDE');
  const [applicableIdsText, setApplicableIdsText] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setDiscountType('PERCENTAGE');
    setDiscountValue('10');
    setMinOrderAmount('');
    setMaxDiscountAmount('');
    setUsageLimit('');
    setPerStudentLimit('1');
    setApplicableScope('SITE_WIDE');
    setApplicableIdsText('');
    setExpiresAt('');
    setIsActive(true);
  };

  const loadForEdit = (c: CouponSummary) => {
    setEditingId(c.id);
    setCode(c.code);
    setDiscountType(c.discountType);
    setDiscountValue(String(c.discountValue));
    setMinOrderAmount(c.minOrderAmount !== null ? String(c.minOrderAmount) : '');
    setMaxDiscountAmount(c.maxDiscountAmount !== null ? String(c.maxDiscountAmount) : '');
    setUsageLimit(c.usageLimit !== null ? String(c.usageLimit) : '');
    setPerStudentLimit(String(c.perStudentLimit));
    setApplicableScope(c.applicableScope);
    setApplicableIdsText(c.applicableProductIds.join(', '));
    setExpiresAt(c.expiresAt ? c.expiresAt.slice(0, 16) : '');
    setIsActive(c.isActive);
  };

  const couponsQuery = useQuery({
    queryKey: ['admin', 'coupons', page, search],
    queryFn: () => paymentsService.listCoupons(page, 15, search),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : null,
        maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        perStudentLimit: Number(perStudentLimit) || 1,
        applicableScope,
        applicableProductIds: applicableIdsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive,
      };
      return editingId
        ? paymentsService.updateCoupon(editingId, payload)
        : paymentsService.createCoupon(payload);
    },
    onSuccess: () => {
      setFeedback({
        type: 'success',
        text: editingId ? 'Coupon updated.' : 'Coupon created.',
      });
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to save coupon.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => paymentsService.deleteCoupon(id),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Coupon deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Could not delete coupon.',
      });
    },
  });

  const items = couponsQuery.data?.data ?? [];
  const meta = couponsQuery.data?.meta;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Coupons &amp; Discounts</h1>
          <p className="text-sm text-muted-foreground">
            Create percentage or fixed-amount coupons with product scopes, caps, and student usage
            limits.
          </p>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>{editingId ? 'Edit Coupon' : 'Create Coupon'}</CardTitle>
              <CardDescription>Server-enforced discount validation rules.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="c-code">Coupon Code</Label>
                <Input
                  id="c-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="SAVE20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="c-type">Type</Label>
                  <select
                    id="c-type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as DiscountTypeKind)}
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="c-val">Value</Label>
                  <Input
                    id="c-val"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="c-min">Min Order</Label>
                  <Input
                    id="c-min"
                    type="number"
                    min="0"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="c-max">Max Discount</Label>
                  <Input
                    id="c-max"
                    type="number"
                    min="0"
                    value={maxDiscountAmount}
                    onChange={(e) => setMaxDiscountAmount(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="c-ulim">Total Usage Cap</Label>
                  <Input
                    id="c-ulim"
                    type="number"
                    min="1"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    placeholder="Unlimited"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="c-plim">Per-Student Limit</Label>
                  <Input
                    id="c-plim"
                    type="number"
                    min="1"
                    value={perStudentLimit}
                    onChange={(e) => setPerStudentLimit(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="c-scope">Applicable Scope</Label>
                <select
                  id="c-scope"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={applicableScope}
                  onChange={(e) => setApplicableScope(e.target.value)}
                >
                  <option value="SITE_WIDE">Site-Wide (All Paid Items)</option>
                  <option value="COURSE">Specific Courses</option>
                  <option value="TEST_SERIES">Specific Test Series</option>
                  <option value="CATEGORY">Category IDs</option>
                </select>
              </div>

              {applicableScope !== 'SITE_WIDE' ? (
                <div className="space-y-1">
                  <Label htmlFor="c-ids">Target IDs (comma-separated)</Label>
                  <Input
                    id="c-ids"
                    value={applicableIdsText}
                    onChange={(e) => setApplicableIdsText(e.target.value)}
                    placeholder="Leave blank for all in scope"
                  />
                </div>
              ) : null}

              <div className="space-y-1">
                <Label htmlFor="c-exp">Expires At (optional)</Label>
                <Input
                  id="c-exp"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Coupon is Active</span>
              </label>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  className="flex-1"
                  disabled={!code.trim() || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                >
                  <Plus className="h-4 w-4" />
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingId
                      ? 'Update Coupon'
                      : 'Create Coupon'}
                </Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Existing Coupons</CardTitle>
                <Input
                  className="max-w-xs"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by code..."
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {couponsQuery.isLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : items.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No coupons found.</p>
              ) : (
                <div className="divide-y rounded-md border">
                  {items.map((coupon) => (
                    <div
                      key={coupon.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">{coupon.code}</span>
                          <Badge variant={coupon.isActive ? 'success' : 'secondary'}>
                            {coupon.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                          <Badge variant="outline">
                            {coupon.discountType === 'PERCENTAGE'
                              ? `${coupon.discountValue}% OFF`
                              : `INR ${coupon.discountValue} OFF`}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Scope: {coupon.applicableScope} | Used: {coupon.usedCount}
                          {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''} | Per-student:{' '}
                          {coupon.perStudentLimit}
                          {coupon.expiresAt
                            ? ` | Expires: ${new Date(coupon.expiresAt).toLocaleDateString()}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => loadForEdit(coupon)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            if (window.confirm(`Delete coupon ${coupon.code}?`)) {
                              deleteMutation.mutate(coupon.id);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {meta && meta.totalPages > 1 ? (
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Prev
                  </Button>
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
      </div>
    </AdminShell>
  );
}
