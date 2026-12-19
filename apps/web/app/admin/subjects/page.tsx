'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS } from '@lms/shared';
import { Layers, Plus, Trash2 } from 'lucide-react';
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
  createAdminSubject,
  createAdminTopic,
  deleteAdminSubject,
  deleteAdminTopic,
  fetchAdminSubjects,
} from '@/services/courses.service';

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminSubjectsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const subjectsQuery = useQuery({
    queryKey: ['admin', 'subjects'],
    queryFn: fetchAdminSubjects,
  });

  const createSubjectMutation = useMutation({
    mutationFn: createAdminSubject,
    onSuccess: () => {
      setName('');
      setSlug('');
      setFeedback({ type: 'success', text: 'Subject created.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create subject.',
      });
    },
  });

  const createTopicMutation = useMutation({
    mutationFn: createAdminTopic,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Topic added.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add topic.',
      });
    },
  });

  const deleteSubjectMutation = useMutation({
    mutationFn: deleteAdminSubject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
    },
  });

  const deleteTopicMutation = useMutation({
    mutationFn: deleteAdminTopic,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.CATEGORIES_MANAGE]}>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Subjects &amp; Topics</h1>
            <p className="text-sm text-muted-foreground">
              Organize subjects and topics for courses, question banks, and performance analytics.
            </p>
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
                Add Subject
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createSubjectMutation.mutate({ name, slug });
                }}
                className="grid gap-4 sm:grid-cols-3"
              >
                <div className="space-y-1">
                  <Label>Subject Name</Label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setSlug(toSlug(e.target.value));
                    }}
                    placeholder="Physics"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Slug</Label>
                  <Input value={slug} onChange={(e) => setSlug(toSlug(e.target.value))} required />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={createSubjectMutation.isPending}>
                    Create Subject
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {subjectsQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {subjectsQuery.data?.map((sub) => (
                <Card key={sub.id}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-primary" />
                      <CardTitle className="text-base">{sub.name}</CardTitle>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => deleteSubjectMutation.mutate(sub.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {sub.topics.length === 0 ? (
                        <span className="text-xs text-muted-foreground">No topics yet.</span>
                      ) : (
                        sub.topics.map((topic) => (
                          <Badge key={topic.id} variant="secondary" className="gap-1.5">
                            {topic.name}
                            <button
                              type="button"
                              aria-label={`Delete ${topic.name}`}
                              onClick={() => deleteTopicMutation.mutate(topic.id)}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              ×
                            </button>
                          </Badge>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const tName = topicInputs[sub.id]?.trim();
                        if (!tName) return;
                        createTopicMutation.mutate({
                          subjectId: sub.id,
                          name: tName,
                          slug: toSlug(tName),
                        });
                        setTopicInputs((prev) => ({ ...prev, [sub.id]: '' }));
                      }}
                      className="flex gap-2"
                    >
                      <Input
                        placeholder="Add topic (e.g. Kinematics)"
                        value={topicInputs[sub.id] ?? ''}
                        onChange={(e) =>
                          setTopicInputs((prev) => ({ ...prev, [sub.id]: e.target.value }))
                        }
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Add
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
