'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type AdminPageSummary, type PublishStatusType } from '@lms/shared';
import { Copy, ExternalLink, Home, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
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
  createAdminPage,
  deleteAdminPage,
  duplicateAdminPage,
  fetchAdminPages,
  setHomepage,
  updateAdminPage,
} from '@/services/cms.service';

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminPagesListPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<PublishStatusType>('DRAFT');
  const [confirmDelete, setConfirmDelete] = useState<AdminPageSummary | null>(null);

  const pagesQuery = useQuery({
    queryKey: ['admin', 'pages', page, search, statusFilter],
    queryFn: () =>
      fetchAdminPages({
        page,
        limit: 15,
        search: search || undefined,
        status: statusFilter || undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: createAdminPage,
    onSuccess: (created) => {
      setShowCreate(false);
      setTitle('');
      setSlug('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] });
      router.push(`/admin/pages/${created.id}`);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create page.',
      });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateAdminPage,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Page duplicated as draft.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to duplicate page.',
      });
    },
  });

  const homepageMutation = useMutation({
    mutationFn: setHomepage,
    onSuccess: (updated) => {
      setFeedback({ type: 'success', text: `"${updated.title}" is now the active homepage.` });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to set homepage.',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: PublishStatusType }) =>
      updateAdminPage(id, { status: nextStatus }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Page status updated.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update page status.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminPage,
    onSuccess: () => {
      setConfirmDelete(null);
      setFeedback({ type: 'success', text: 'Page deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete page.',
      });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.CMS_PAGES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Pages &amp; Homepage Builder</h1>
              <p className="text-sm text-muted-foreground">
                Create, edit, publish, schedule, duplicate, and assign your dynamic website pages.
              </p>
            </div>
            <Button onClick={() => setShowCreate((prev) => !prev)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close' : 'Create Page'}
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
                <CardTitle>New CMS Page</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setFeedback(null);
                    createMutation.mutate({ title, slug, status, sections: [] });
                  }}
                  className="grid gap-4 sm:grid-cols-4"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="page-title">Page Title</Label>
                    <Input
                      id="page-title"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setSlug(toSlug(e.target.value));
                      }}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="page-slug">URL Slug</Label>
                    <Input
                      id="page-slug"
                      value={slug}
                      onChange={(e) => setSlug(toSlug(e.target.value))}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="page-status">Initial Status</Label>
                    <select
                      id="page-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PublishStatusType)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                      {createMutation.isPending ? 'Creating...' : 'Create & Open Builder'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {confirmDelete ? (
            <Alert variant="destructive">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <p>
                  Delete page <strong>{confirmDelete.title}</strong> (/{confirmDelete.slug})?
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteMutation.mutate(confirmDelete.id)}
                    disabled={deleteMutation.isPending}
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
              <div className="grid gap-3 md:grid-cols-3">
                <div className="relative md:col-span-2">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search pages by title or slug..."
                    className="pl-9"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <select
                  aria-label="Filter pages by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="SCHEDULED">SCHEDULED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {pagesQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : pagesQuery.data && pagesQuery.data.pages.length > 0 ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="py-3 pr-4">Page</th>
                          <th className="py-3 pr-4">Blocks</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {pagesQuery.data.pages.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-foreground">{p.title}</span>
                                {p.isHomepage ? (
                                  <Badge variant="default">
                                    <Home className="mr-1 h-3 w-3" />
                                    Homepage
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="text-xs text-muted-foreground">/{p.slug}</p>
                            </td>
                            <td className="py-3 pr-4 text-muted-foreground">
                              {p.sectionCount} section(s)
                            </td>
                            <td className="py-3 pr-4">
                              <Badge
                                variant={
                                  p.status === 'PUBLISHED'
                                    ? 'success'
                                    : p.status === 'SCHEDULED'
                                      ? 'warning'
                                      : 'outline'
                                }
                              >
                                {p.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <Button asChild size="sm" variant="default">
                                  <Link href={`/admin/pages/${p.id}`}>
                                    <Pencil className="h-3.5 w-3.5" />
                                    Builder
                                  </Link>
                                </Button>
                                {!p.isHomepage ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => homepageMutation.mutate(p.id)}
                                    disabled={homepageMutation.isPending}
                                    title="Set as Homepage"
                                  >
                                    <Star className="h-3.5 w-3.5" />
                                    Set Home
                                  </Button>
                                ) : null}
                                {p.status === 'PUBLISHED' && !p.isHomepage ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      statusMutation.mutate({ id: p.id, nextStatus: 'DRAFT' })
                                    }
                                  >
                                    Unpublish
                                  </Button>
                                ) : p.status !== 'PUBLISHED' ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      statusMutation.mutate({ id: p.id, nextStatus: 'PUBLISHED' })
                                    }
                                  >
                                    Publish
                                  </Button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => duplicateMutation.mutate(p.id)}
                                  title="Duplicate Page"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>
                                <Button asChild size="sm" variant="ghost" title="Open Live Page">
                                  <Link
                                    href={p.isHomepage ? '/' : `/${p.slug}`}
                                    target="_blank"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </Link>
                                </Button>
                                {!p.isHomepage ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => setConfirmDelete(p)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
                    <span>
                      Page {pagesQuery.data.meta.page} of {pagesQuery.data.meta.totalPages}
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
                        disabled={page >= pagesQuery.data.meta.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No pages found.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
