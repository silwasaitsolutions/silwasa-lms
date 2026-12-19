'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS } from '@lms/shared';
import { GraduationCap, Plus } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  createAdminInstructor,
  fetchAdminInstructors,
  updateAdminInstructor,
} from '@/services/courses.service';

export default function AdminInstructorsPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const instructorsQuery = useQuery({
    queryKey: ['admin', 'instructors'],
    queryFn: fetchAdminInstructors,
  });

  const createMutation = useMutation({
    mutationFn: createAdminInstructor,
    onSuccess: () => {
      setShowCreate(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setHeadline('');
      setBio('');
      setFeedback({ type: 'success', text: 'Instructor account and profile created.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'instructors'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create instructor.',
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateAdminInstructor(id, { isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'instructors'] });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.COURSES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Instructor Management</h1>
              <p className="text-sm text-muted-foreground">
                Add educators, manage biographies, and assign courses.
              </p>
            </div>
            <Button onClick={() => setShowCreate((p) => !p)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close' : 'Add Instructor'}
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
                <CardTitle>New Instructor</CardTitle>
                <CardDescription>
                  Creates a verified instructor account with restricted course access.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createMutation.mutate({ fullName, email, password, headline, bio });
                  }}
                  className="grid gap-4 sm:grid-cols-2"
                >
                  <div className="space-y-1">
                    <Label>Full Name</Label>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                  </div>
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Initial Password</Label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Headline</Label>
                    <Input
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="Senior Physics Faculty"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Biography</Label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? 'Creating...' : 'Create Instructor'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {instructorsQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {instructorsQuery.data?.map((inst) => (
                <Card key={inst.id}>
                  <CardHeader className="flex flex-row items-start justify-between space-y-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <GraduationCap className="h-4 w-4 text-primary" />
                        <CardTitle className="text-base">{inst.fullName}</CardTitle>
                      </div>
                      <CardDescription>{inst.headline || inst.email}</CardDescription>
                    </div>
                    <Badge variant={inst.isActive ? 'success' : 'secondary'}>
                      {inst.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">{inst.bio || 'No biography set.'}</p>
                    <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span>
                        {inst.courseCount} courses · {inst.testSeriesCount} test series
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          toggleMutation.mutate({ id: inst.id, isActive: !inst.isActive })
                        }
                      >
                        {inst.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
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
