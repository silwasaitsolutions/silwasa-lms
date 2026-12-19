'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type AdminUserSummary, type UserStatusType } from '@lms/shared';
import { Plus, Search, Trash2, UserCheck, UserX } from 'lucide-react';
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
  createAdminUser,
  deleteAdminUser,
  fetchAdminRoles,
  fetchAdminUsers,
  updateAdminUser,
} from '@/services/adminUsers.service';

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Create user panel state
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<UserStatusType>('ACTIVE');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  // Edit roles panel state
  const [editingUser, setEditingUser] = useState<AdminUserSummary | null>(null);
  const [editRoleIds, setEditRoleIds] = useState<string[]>([]);

  // Delete confirmation state
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUserSummary | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', page, search, statusFilter, roleFilter],
    queryFn: () =>
      fetchAdminUsers({
        page,
        limit: 15,
        search: search || undefined,
        status: statusFilter || undefined,
        roleCode: roleFilter || undefined,
      }),
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: fetchAdminRoles,
  });

  const createMutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'User created successfully.' });
      setShowCreate(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setSelectedRoleIds([]);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create user.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: Parameters<typeof updateAdminUser>[1];
    }) => updateAdminUser(userId, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'User updated successfully.' });
      setEditingUser(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update user.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminUser,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'User deleted successfully.' });
      setConfirmDeleteUser(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete user.',
      });
    },
  });

  const toggleRoleSelection = (roleId: string, list: string[], setter: (next: string[]) => void) => {
    setter(list.includes(roleId) ? list.filter((id) => id !== roleId) : [...list, roleId]);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    createMutation.mutate({
      fullName,
      email,
      phone: phone || undefined,
      password,
      status,
      roleIds: selectedRoleIds,
    });
  };

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.USERS_ROLES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
              <p className="text-sm text-muted-foreground">
                Create users, assign roles, and control account status.
              </p>
            </div>
            <Button onClick={() => setShowCreate((prev) => !prev)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close Form' : 'New User'}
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
                <CardTitle>Create User</CardTitle>
                <CardDescription>Assign one or more RBAC roles to the new user.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="new-name">Full Name</Label>
                      <Input
                        id="new-name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-email">Email</Label>
                      <Input
                        id="new-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-phone">Phone (Optional)</Label>
                      <Input
                        id="new-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-password">Initial Password</Label>
                      <Input
                        id="new-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-status">Status</Label>
                      <select
                        id="new-status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value as UserStatusType)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Roles</Label>
                    <div className="flex flex-wrap gap-3">
                      {rolesQuery.data?.map((role) => (
                        <label
                          key={role.id}
                          className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={selectedRoleIds.includes(role.id)}
                            onChange={() =>
                              toggleRoleSelection(role.id, selectedRoleIds, setSelectedRoleIds)
                            }
                          />
                          <span>{role.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={createMutation.isPending || selectedRoleIds.length === 0}
                  >
                    {createMutation.isPending ? 'Creating...' : 'Create User'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {editingUser ? (
            <Card>
              <CardHeader>
                <CardTitle>Edit Roles — {editingUser.fullName}</CardTitle>
                <CardDescription>{editingUser.email}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-3">
                  {rolesQuery.data?.map((role) => (
                    <label
                      key={role.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={editRoleIds.includes(role.id)}
                        onChange={() => toggleRoleSelection(role.id, editRoleIds, setEditRoleIds)}
                      />
                      <span>{role.name}</span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() =>
                      updateMutation.mutate({
                        userId: editingUser.id,
                        payload: { roleIds: editRoleIds },
                      })
                    }
                    disabled={updateMutation.isPending || editRoleIds.length === 0}
                  >
                    Save Roles
                  </Button>
                  <Button variant="outline" onClick={() => setEditingUser(null)}>
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {confirmDeleteUser ? (
            <Alert variant="destructive">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <p>
                  Confirm soft deletion of <strong>{confirmDeleteUser.email}</strong>? Their
                  sessions will be revoked immediately.
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteMutation.mutate(confirmDeleteUser.id)}
                    disabled={deleteMutation.isPending}
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDeleteUser(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <div className="grid gap-3 md:grid-cols-4">
                <div className="relative md:col-span-2">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, email, or phone..."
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
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="DEACTIVATED">DEACTIVATED</option>
                </select>
                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">All Roles</option>
                  {rolesQuery.data?.map((role) => (
                    <option key={role.id} value={role.code}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {usersQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : usersQuery.data && usersQuery.data.users.length > 0 ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="py-3 pr-4">User</th>
                          <th className="py-3 pr-4">Roles</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {usersQuery.data.users.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-foreground">{u.fullName}</p>
                              <p className="text-xs text-muted-foreground">{u.email}</p>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="flex flex-wrap gap-1">
                                {u.roles.map((r) => (
                                  <Badge key={r.id} variant="secondary">
                                    {r.name}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <Badge
                                variant={
                                  u.status === 'ACTIVE'
                                    ? 'success'
                                    : u.status === 'PENDING_VERIFICATION'
                                      ? 'warning'
                                      : 'outline'
                                }
                              >
                                {u.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingUser(u);
                                    setEditRoleIds(u.roles.map((r) => r.id));
                                  }}
                                >
                                  Roles
                                </Button>
                                {u.status === 'ACTIVE' ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      updateMutation.mutate({
                                        userId: u.id,
                                        payload: { status: 'SUSPENDED' },
                                      })
                                    }
                                  >
                                    <UserX className="h-3.5 w-3.5" />
                                    Suspend
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      updateMutation.mutate({
                                        userId: u.id,
                                        payload: { status: 'ACTIVE' },
                                      })
                                    }
                                  >
                                    <UserCheck className="h-3.5 w-3.5" />
                                    Activate
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setConfirmDeleteUser(u)}
                                  className="text-destructive hover:text-destructive"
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
                      Page {usersQuery.data.meta.page} of {usersQuery.data.meta.totalPages} (
                      {usersQuery.data.meta.total} users)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page >= usersQuery.data.meta.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No users match the selected filters.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
