'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type PublishStatusType, type TestTypeKind } from '@lms/shared';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  createAdminTest,
  deleteAdminTest,
  fetchAdminTestSeries,
  fetchAdminTests,
} from '@/services/exams.service';

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminTestsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [testSeriesId, setTestSeriesId] = useState('');
  const [testType, setTestType] = useState<TestTypeKind>('FULL_MOCK');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [maximumMarks, setMaximumMarks] = useState('100');
  const [passingMarks, setPassingMarks] = useState('40');
  const [isFree, setIsFree] = useState(true);
  const [status, setStatus] = useState<PublishStatusType>('PUBLISHED');
  const [feedback, setFeedback] = useState<string | null>(null);

  const testsQuery = useQuery({
    queryKey: ['admin', 'tests', search, seriesFilter],
    queryFn: () =>
      fetchAdminTests({
        search: search || undefined,
        testSeriesId: seriesFilter || undefined,
      }),
  });

  const seriesQuery = useQuery({
    queryKey: ['admin', 'test-series', 'select'],
    queryFn: () => fetchAdminTestSeries({ limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: createAdminTest,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tests'] });
      router.push(`/admin/tests/${created.id}`);
    },
    onError: (err) => {
      setFeedback(err instanceof Error ? err.message : 'Unable to create test.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminTest,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tests'] });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.EXAMS_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Examinations &amp; Tests</h1>
              <p className="text-sm text-muted-foreground">
                Configure mock tests, practice tests, negative marking, timers, and question sets.
              </p>
            </div>
            <Button onClick={() => setShowCreate((p) => !p)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close' : 'Create Test'}
            </Button>
          </div>

          {feedback ? <Alert variant="destructive">{feedback}</Alert> : null}

          {showCreate ? (
            <Card>
              <CardHeader>
                <CardTitle>Create Examination</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setFeedback(null);
                    createMutation.mutate({
                      title,
                      slug,
                      testSeriesId: testSeriesId || null,
                      testType,
                      durationMinutes: Number(durationMinutes),
                      maximumMarks: Number(maximumMarks),
                      passingMarks: Number(passingMarks),
                      isFree,
                      status,
                    });
                  }}
                  className="grid gap-4 sm:grid-cols-4"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Test Title</Label>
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
                    <Label>Test Series (Optional)</Label>
                    <select
                      value={testSeriesId}
                      onChange={(e) => setTestSeriesId(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">Standalone Practice Test</option>
                      {seriesQuery.data?.testSeries.map((ts) => (
                        <option key={ts.id} value={ts.id}>
                          {ts.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Type</Label>
                    <select
                      value={testType}
                      onChange={(e) => setTestType(e.target.value as TestTypeKind)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="FULL_MOCK">FULL_MOCK</option>
                      <option value="SUBJECT_WISE">SUBJECT_WISE</option>
                      <option value="CHAPTER_WISE">CHAPTER_WISE</option>
                      <option value="TOPIC_WISE">TOPIC_WISE</option>
                      <option value="PRACTICE">PRACTICE</option>
                      <option value="PREVIOUS_YEAR">PREVIOUS_YEAR</option>
                      <option value="DAILY_QUIZ">DAILY_QUIZ</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Duration (Minutes)</Label>
                    <Input
                      type="number"
                      min="1"
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Maximum Marks</Label>
                    <Input
                      type="number"
                      min="0"
                      value={maximumMarks}
                      onChange={(e) => setMaximumMarks(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Passing Marks</Label>
                    <Input
                      type="number"
                      min="0"
                      value={passingMarks}
                      onChange={(e) => setPassingMarks(e.target.value)}
                      required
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
                  <label className="flex items-center gap-2 pt-6 text-sm">
                    <input
                      type="checkbox"
                      checked={isFree}
                      onChange={(e) => setIsFree(e.target.checked)}
                    />
                    <span>Free Test</span>
                  </label>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                      Create &amp; Assign Questions
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tests..."
                    className="pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter by test series"
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Test Series</option>
                  {seriesQuery.data?.testSeries.map((ts) => (
                    <option key={ts.id} value={ts.id}>
                      {ts.title}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {testsQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : testsQuery.data && testsQuery.data.tests.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-3 pr-4">Test</th>
                        <th className="py-3 pr-4">Config</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {testsQuery.data.tests.map((test) => (
                        <tr key={test.id}>
                          <td className="py-3 pr-4">
                            <p className="font-medium">{test.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {test.testType} · {test.testSeriesTitle || 'Standalone'}
                            </p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-muted-foreground">
                            {test.totalQuestions} Qs · {test.durationMinutes} min · {test.maximumMarks}{' '}
                            marks
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex gap-1.5">
                              <Badge variant={test.status === 'PUBLISHED' ? 'success' : 'outline'}>
                                {test.status}
                              </Badge>
                              {test.isFree ? <Badge variant="secondary">Free</Badge> : null}
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button asChild size="sm">
                                <Link href={`/admin/tests/${test.id}`}>
                                  <Pencil className="h-3.5 w-3.5" />
                                  Configure &amp; Questions
                                </Link>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => deleteMutation.mutate(test.id)}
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
                <p className="py-8 text-center text-sm text-muted-foreground">No tests found.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
