'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, ROLE_CODES, type RoleSummary } from '@lms/shared';
import { Plus, Shield, Trash2 } from 'lucide-react';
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
  createAdminRole,
  deleteAdminRole,
  fetchAdminPermissions,
  fetchAdminRoles,
  updateAdminRole,
} from '@/services/adminUsers.service';

export default function AdminRolesPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Create custom role state
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [newPerms, setNewPerms] = useState<string[]>([]);

  // Edit role state
  const [editingRole, setEditingRole] = useState<RoleSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editPerms, setEditPerms] = useState<string[]>([]);

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: fetchAdminRoles,
  });

  const permissionsQuery = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: fetchAdminPermissions,
  });

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof permissionsQuery.data>>();
    for (const perm of permissionsQuery.data ?? []) {
      const list = groups.get(perm.module) ?? [];
      list.push(perm);
      groups.set(perm.module, list);
    }
    return Array.from(groups.entries());
  }, [permissionsQuery.data]);

  const createMutation = useMutation({
    mutationFn: createAdminRole,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Custom role created successfully.' });
      setShowCreate(false);
      setCode('');
      setName('');
      setDescription('');
      setNewPerms([]);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create role.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      roleId,
      payload,
    }: {
      roleId: string;
      payload: Parameters<typeof updateAdminRole>[1];
    }) => updateAdminRole(roleId, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Role permissions updated.' });
      setEditingRole(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update role.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminRole,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Role deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete role.',
      });
    },
  });

  const togglePerm = (permCode: string, list: string[], setter: (next: string[]) => void) => {
    setter(list.includes(permCode) ? list.filter((c) => c !== permCode) : [...list, permCode]);
  };

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.USERS_ROLES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Roles & Permissions</h1>
              <p className="text-sm text-muted-foreground">
                Configure role-based access control and granular module permissions.
              </p>
            </div>
            <Button onClick={() => setShowCreate((prev) => !prev)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close Form' : 'Create Custom Role'}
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
                <CardTitle>Create Custom Role</CardTitle>
                <CardDescription>
                  Define a new role code (e.g. CONTENT_EDITOR) and assign permissions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setFeedback(null);
                    createMutation.mutate({
                      code,
                      name,
                      description: description || undefined,
                      permissionCodes: newPerms,
                    });
                  }}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="role-code">Role Code</Label>
                      <Input
                        id="role-code"
                        placeholder="CONTENT_EDITOR"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="role-name">Role Name</Label>
                      <Input
                        id="role-name"
                        placeholder="Content Editor"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="role-desc">Description</Label>
                      <Input
                        id="role-desc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {groupedPermissions.map(([moduleName, perms]) => (
                      <div key={moduleName} className="rounded-lg border p-3">
                        <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                          {moduleName}
                        </p>
                        <div className="space-y-1.5">
                          {perms.map((perm) => (
                            <label
                              key={perm.id}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <input
                                type="checkbox"
                                checked={newPerms.includes(perm.code)}
                                onChange={() => togglePerm(perm.code, newPerms, setNewPerms)}
                              />
                              <span>{perm.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? 'Creating...' : 'Create Role'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {editingRole ? (
            <Card>
              <CardHeader>
                <CardTitle>Edit Role — {editingRole.code}</CardTitle>
                <CardDescription>
                  Update role label and assigned permissions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="max-w-sm space-y-1.5">
                  <Label htmlFor="edit-role-name">Role Name</Label>
                  <Input
                    id="edit-role-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {groupedPermissions.map(([moduleName, perms]) => (
                    <div key={moduleName} className="rounded-lg border p-3">
                      <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                        {moduleName}
                      </p>
                      <div className="space-y-1.5">
                        {perms.map((perm) => (
                          <label
                            key={perm.id}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              checked={editPerms.includes(perm.code)}
                              onChange={() => togglePerm(perm.code, editPerms, setEditPerms)}
                            />
                            <span>{perm.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() =>
                      updateMutation.mutate({
                        roleId: editingRole.id,
                        payload: {
                          name: editName,
                          permissionCodes:
                            editingRole.code === ROLE_CODES.SUPER_ADMIN ? undefined : editPerms,
                        },
                      })
                    }
                    disabled={updateMutation.isPending}
                  >
                    Save Changes
                  </Button>
                  <Button variant="outline" onClick={() => setEditingRole(null)}>
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {rolesQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {rolesQuery.data?.map((role) => (
                <Card key={role.id}>
                  <CardHeader className="flex flex-row items-start justify-between space-y-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-primary" />
                        <CardTitle>{role.name}</CardTitle>
                        {role.isSystem ? <Badge variant="secondary">System</Badge> : null}
                      </div>
                      <CardDescription className="mt-1">
                        {role.code} · {role.userCount} user(s) · {role.permissions.length}{' '}
                        permission(s)
                      </CardDescription>
                    </div>
                    <div className="flex gap-1.5">
                      {role.code !== ROLE_CODES.SUPER_ADMIN ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingRole(role);
                            setEditName(role.name);
                            setEditPerms(role.permissions);
                          }}
                        >
                          Edit
                        </Button>
                      ) : null}
                      {!role.isSystem ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteMutation.mutate(role.id)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="mb-2 text-xs text-muted-foreground">
                      {role.description || 'No description'}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {role.permissions.slice(0, 6).map((perm) => (
                        <Badge key={perm} variant="outline">
                          {perm}
                        </Badge>
                      ))}
                      {role.permissions.length > 6 ? (
                        <Badge variant="secondary">+{role.permissions.length - 6} more</Badge>
                      ) : null}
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
