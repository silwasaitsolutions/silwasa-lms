'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type CategorySummary, type CategoryTargetTypeKind } from '@lms/shared';
import { FolderTree, Plus, Trash2 } from 'lucide-react';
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
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
} from '@/services/courses.service';

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [targetFilter, setTargetFilter] = useState<CategoryTargetTypeKind | ''>('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [targetType, setTargetType] = useState<CategoryTargetTypeKind>('COURSE');
  const [parentId, setParentId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CategorySummary | null>(null);
  const [reassignId, setReassignId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', targetFilter],
    queryFn: () => fetchAdminCategories(targetFilter || undefined),
  });

  const createMutation = useMutation({
    mutationFn: createAdminCategory,
    onSuccess: () => {
      setName('');
      setSlug('');
      setParentId('');
      setFeedback({ type: 'success', text: 'Category created.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create category.',
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateAdminCategory(id, { isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, reassign }: { id: string; reassign?: string }) =>
      deleteAdminCategory(id, reassign || undefined),
    onSuccess: () => {
      setDeleteTarget(null);
      setReassignId('');
      setFeedback({ type: 'success', text: 'Category deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete category.',
      });
    },
  });

  const categories = categoriesQuery.data ?? [];
  const sameTypeParents = categories.filter((c) => c.targetType === targetType);

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.CATEGORIES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Category Management</h1>
              <p className="text-sm text-muted-foreground">
                Hierarchical categories for Courses, Test Series, Blogs, and Resources.
              </p>
            </div>
            <select
              aria-label="Filter category target type"
              value={targetFilter}
              onChange={(e) => setTargetFilter(e.target.value as CategoryTargetTypeKind | '')}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Types</option>
              <option value="COURSE">Courses</option>
              <option value="TEST_SERIES">Test Series</option>
              <option value="BLOG">Blogs</option>
              <option value="RESOURCE">Resources</option>
            </select>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-primary" />
                Add Category
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createMutation.mutate({
                    name,
                    slug,
                    targetType,
                    parentId: parentId || null,
                    isActive: true,
                  });
                }}
                className="grid gap-4 sm:grid-cols-5"
              >
                <div className="space-y-1">
                  <Label>Name</Label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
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
                  <Label>Target Type</Label>
                  <select
                    value={targetType}
                    onChange={(e) => {
                      setTargetType(e.target.value as CategoryTargetTypeKind);
                      setParentId('');
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="COURSE">COURSE</option>
                    <option value="TEST_SERIES">TEST_SERIES</option>
                    <option value="BLOG">BLOG</option>
                    <option value="RESOURCE">RESOURCE</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Parent Category</Label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">None (Top Level)</option>
                    {sameTypeParents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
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

          {deleteTarget ? (
            <Alert variant="destructive">
              <div className="space-y-3">
                <p>
                  Delete category <strong>{deleteTarget.name}</strong>? If it has assigned courses
                  or subcategories, select a replacement category below:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reassignId}
                    onChange={(e) => setReassignId(e.target.value)}
                    className="flex h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">No reassignment (only if unused)</option>
                    {categories
                      .filter(
                        (c) =>
                          c.id !== deleteTarget.id && c.targetType === deleteTarget.targetType,
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Reassign to: {c.name}
                        </option>
                      ))}
                  </select>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      deleteMutation.mutate({ id: deleteTarget.id, reassign: reassignId })
                    }
                  >
                    Confirm Delete
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeleteTarget(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardContent className="pt-6">
              {categoriesQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : categories.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-3 pr-4">Category</th>
                        <th className="py-3 pr-4">Type</th>
                        <th className="py-3 pr-4">Usage</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {categories.map((cat) => {
                        const parent = categories.find((p) => p.id === cat.parentId);
                        return (
                          <tr key={cat.id}>
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2">
                                <FolderTree className="h-4 w-4 text-primary" />
                                <span className="font-medium">
                                  {parent ? `${parent.name} → ` : ''}
                                  {cat.name}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground">/{cat.slug}</p>
                            </td>
                            <td className="py-3 pr-4">
                              <Badge variant="outline">{cat.targetType}</Badge>
                            </td>
                            <td className="py-3 pr-4 text-xs text-muted-foreground">
                              {cat.courseCount} courses · {cat.testSeriesCount} test series
                            </td>
                            <td className="py-3 pr-4">
                              <Badge variant={cat.isActive ? 'success' : 'secondary'}>
                                {cat.isActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    toggleMutation.mutate({
                                      id: cat.id,
                                      isActive: !cat.isActive,
                                    })
                                  }
                                >
                                  {cat.isActive ? 'Disable' : 'Enable'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive"
                                  onClick={() => setDeleteTarget(cat)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No categories found.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
