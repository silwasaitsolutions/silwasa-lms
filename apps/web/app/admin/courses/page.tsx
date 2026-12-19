'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PERMISSIONS,
  type CourseListItem,
  type PricingTypeKind,
} from '@lms/shared';
import { ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  createAdminCourse,
  deleteAdminCourse,
  fetchAdminCategories,
  fetchAdminCourses,
} from '@/services/courses.service';

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminCoursesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pricingFilter, setPricingFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [pricingType, setPricingType] = useState<PricingTypeKind>('FREE');
  const [regularPrice, setRegularPrice] = useState('0');
  const [confirmDelete, setConfirmDelete] = useState<CourseListItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses', page, search, statusFilter, pricingFilter, categoryFilter],
    queryFn: () =>
      fetchAdminCourses({
        page,
        limit: 15,
        search: search || undefined,
        status: statusFilter || undefined,
        pricingType: pricingFilter || undefined,
        categoryId: categoryFilter || undefined,
      }),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'COURSE'],
    queryFn: () => fetchAdminCategories('COURSE'),
  });

  const createMutation = useMutation({
    mutationFn: createAdminCourse,
    onSuccess: (created) => {
      setShowCreate(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
      router.push(`/admin/courses/${created.id}`);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create course.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminCourse,
    onSuccess: () => {
      setConfirmDelete(null);
      setFeedback({ type: 'success', text: 'Course archived and deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.COURSES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Course Management</h1>
              <p className="text-sm text-muted-foreground">
                Create free or paid courses, build modules &amp; lessons, and track enrollments.
              </p>
            </div>
            <Button onClick={() => setShowCreate((prev) => !prev)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close' : 'Create Course'}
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
                <CardTitle>New Course</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createMutation.mutate({
                      title,
                      slug,
                      pricingType,
                      regularPrice: pricingType === 'FREE' ? 0 : Number(regularPrice || 0),
                      status: 'DRAFT',
                    });
                  }}
                  className="grid gap-4 sm:grid-cols-5"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Course Title</Label>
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
                      <Label>Regular Price</Label>
                      <Input
                        type="number"
                        min="1"
                        step="0.01"
                        value={regularPrice}
                        onChange={(e) => setRegularPrice(e.target.value)}
                        required
                      />
                    </div>
                  ) : null}
                  <div className="flex items-end">
                    <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                      Create &amp; Build
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {confirmDelete ? (
            <Alert variant="destructive">
              <div className="flex items-center justify-between gap-3">
                <p>
                  Delete course <strong>{confirmDelete.title}</strong>?
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteMutation.mutate(confirmDelete.id)}
                  >
                    Confirm Delete
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmDelete(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <div className="grid gap-3 md:grid-cols-4">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search courses..."
                    className="pl-9"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
                <select
                  aria-label="Filter by pricing"
                  value={pricingFilter}
                  onChange={(e) => {
                    setPricingFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Pricing</option>
                  <option value="FREE">Free</option>
                  <option value="PAID">Paid</option>
                </select>
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Categories</option>
                  {categoriesQuery.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {coursesQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : coursesQuery.data && coursesQuery.data.courses.length > 0 ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="py-3 pr-4">Course</th>
                          <th className="py-3 pr-4">Curriculum</th>
                          <th className="py-3 pr-4">Pricing</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {coursesQuery.data.courses.map((course) => (
                          <tr key={course.id}>
                            <td className="py-3 pr-4">
                              <p className="font-medium">{course.title}</p>
                              <p className="text-xs text-muted-foreground">
                                {course.category?.name ?? 'Uncategorized'} ·{' '}
                                {course.instructor?.fullName ?? 'No instructor'}
                              </p>
                            </td>
                            <td className="py-3 pr-4 text-xs text-muted-foreground">
                              {course.moduleCount} modules · {course.lessonCount} lessons ·{' '}
                              {course.enrollmentCount} enrolled
                            </td>
                            <td className="py-3 pr-4">
                              {course.pricingType === 'FREE' ? (
                                <Badge variant="success">FREE</Badge>
                              ) : (
                                <span className="font-medium">
                                  {course.currency}{' '}
                                  {(course.salePrice ?? course.regularPrice).toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              <Badge
                                variant={course.status === 'PUBLISHED' ? 'success' : 'outline'}
                              >
                                {course.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex gap-1.5">
                                <Button asChild size="sm">
                                  <Link href={`/admin/courses/${course.id}`}>
                                    <Pencil className="h-3.5 w-3.5" />
                                    Manage
                                  </Link>
                                </Button>
                                {course.status === 'PUBLISHED' ? (
                                  <Button asChild size="sm" variant="ghost">
                                    <Link href={`/courses/${course.slug}`} target="_blank">
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </Link>
                                  </Button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive"
                                  onClick={() => setConfirmDelete(course)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
                    <span>
                      Page {coursesQuery.data.meta.page} of {coursesQuery.data.meta.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={page >= coursesQuery.data.meta.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No courses created yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
