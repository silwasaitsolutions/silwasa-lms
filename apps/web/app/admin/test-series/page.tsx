'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PERMISSIONS,
  type PricingTypeKind,
  type PublishStatusType,
} from '@lms/shared';
import { Plus, Search, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  createAdminTestSeries,
  deleteAdminTestSeries,
  fetchAdminTestSeries,
  updateAdminTestSeries,
} from '@/services/exams.service';

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminTestSeriesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [examType, setExamType] = useState('');
  const [pricingType, setPricingType] = useState<PricingTypeKind>('FREE');
  const [regularPrice, setRegularPrice] = useState('0');
  const [status, setStatus] = useState<PublishStatusType>('PUBLISHED');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const seriesQuery = useQuery({
    queryKey: ['admin', 'test-series', search],
    queryFn: () => fetchAdminTestSeries({ search: search || undefined }),
  });

  const createMutation = useMutation({
    mutationFn: createAdminTestSeries,
    onSuccess: () => {
      setShowCreate(false);
      setTitle('');
      setSlug('');
      setExamType('');
      setFeedback({ type: 'success', text: 'Test series created.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'test-series'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create test series.',
      });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: PublishStatusType }) =>
      updateAdminTestSeries(id, { status: nextStatus }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'test-series'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminTestSeries,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'test-series'] });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.TEST_SERIES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Test Series Management</h1>
              <p className="text-sm text-muted-foreground">
                Create free or paid online test series and link mock examinations.
              </p>
            </div>
            <Button onClick={() => setShowCreate((p) => !p)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close' : 'New Test Series'}
            </Button>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          {showCreate ? (
            <Card>
              <CardHeader>
                <CardTitle>Create Test Series</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createMutation.mutate({
                      title,
                      slug,
                      examType: examType || undefined,
                      pricingType,
                      regularPrice: pricingType === 'FREE' ? 0 : Number(regularPrice || 0),
                      status,
                    });
                  }}
                  className="grid gap-4 sm:grid-cols-5"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Title</Label>
                    <Input
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setSlug(toSlug(e.target.value));
                      }}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Slug</Label>
                    <Input value={slug} onChange={(e) => setSlug(toSlug(e.target.value))} required />
                  </div>
                  <div className="space-y-1">
                    <Label>Pricing</Label>
                    <select
                      value={pricingType}
                      onChange={(e) => setPricingType(e.target.value as PricingTypeKind)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="FREE">FREE</option>
                      <option value="PAID">PAID</option>
                    </select>
                  </div>
                  {pricingType === 'PAID' ? (
                    <div className="space-y-1">
                      <Label>Price</Label>
                      <Input
                        type="number"
                        min="1"
                        value={regularPrice}
                        onChange={(e) => setRegularPrice(e.target.value)}
                      />
                    </div>
                  ) : null}
                  <div className="space-y-1">
                    <Label>Exam Type</Label>
                    <Input
                      placeholder="e.g. JEE / NEET / UPSC"
                      value={examType}
                      onChange={(e) => setExamType(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Status</Label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PublishStatusType)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="DRAFT">DRAFT</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                      Create
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search test series..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent>
              {seriesQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : seriesQuery.data && seriesQuery.data.testSeries.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-3 pr-4">Test Series</th>
                        <th className="py-3 pr-4">Tests</th>
                        <th className="py-3 pr-4">Pricing</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {seriesQuery.data.testSeries.map((ts) => (
                        <tr key={ts.id}>
                          <td className="py-3 pr-4">
                            <p className="font-medium">{ts.title}</p>
                            <p className="text-xs text-muted-foreground">
                              /{ts.slug} {ts.examType ? `· ${ts.examType}` : ''}
                            </p>
                          </td>
                          <td className="py-3 pr-4">{ts.totalTests}</td>
                          <td className="py-3 pr-4">
                            <Badge variant={ts.pricingType === 'FREE' ? 'success' : 'outline'}>
                              {ts.pricingType === 'FREE'
                                ? 'FREE'
                                : `${ts.currency} ${ts.regularPrice}`}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant={ts.status === 'PUBLISHED' ? 'success' : 'outline'}>
                              {ts.status}
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/admin/tests?testSeriesId=${ts.id}`}>Tests</Link>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  toggleStatusMutation.mutate({
                                    id: ts.id,
                                    nextStatus: ts.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                                  })
                                }
                              >
                                {ts.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => deleteMutation.mutate(ts.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No test series found.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
