import type {
  AdminUserSummary,
  PaginationMeta,
  PermissionSummary,
  RoleSummary,
  UserStatusType,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

export async function fetchAdminUsers(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  roleCode?: string;
}): Promise<{ users: AdminUserSummary[]; meta: PaginationMeta }> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.search) searchParams.set('search', params.search);
  if (params.status) searchParams.set('status', params.status);
  if (params.roleCode) searchParams.set('roleCode', params.roleCode);

  const res = await apiRequestWithMeta<AdminUserSummary[]>(
    `/admin/users?${searchParams.toString()}`,
  );
  return {
    users: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function createAdminUser(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  status: UserStatusType;
  roleIds: string[];
}): Promise<AdminUserSummary> {
  return apiRequest<AdminUserSummary>('/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminUser(
  userId: string,
  input: {
    fullName?: string;
    phone?: string | null;
    status?: UserStatusType;
    roleIds?: string[];
  },
): Promise<AdminUserSummary> {
  return apiRequest<AdminUserSummary>(`/admin/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminUser(userId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/users/${userId}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminRoles(): Promise<RoleSummary[]> {
  return apiRequest<RoleSummary[]>('/admin/roles');
}

export async function fetchAdminPermissions(): Promise<PermissionSummary[]> {
  return apiRequest<PermissionSummary[]>('/admin/permissions');
}

export async function createAdminRole(input: {
  code: string;
  name: string;
  description?: string;
  permissionCodes: string[];
}): Promise<RoleSummary> {
  return apiRequest<RoleSummary>('/admin/roles', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminRole(
  roleId: string,
  input: {
    name?: string;
    description?: string | null;
    permissionCodes?: string[];
  },
): Promise<RoleSummary> {
  return apiRequest<RoleSummary>(`/admin/roles/${roleId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminRole(roleId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/roles/${roleId}`, {
    method: 'DELETE',
  });
}
