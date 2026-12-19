import bcrypt from 'bcryptjs';
import {
  ROLE_CODES,
  type AdminUserSummary,
  type PaginationMeta,
  type PermissionSummary,
  type RoleSummary,
} from '@lms/shared';
import type { UserStatus } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  adminUserRepository,
  type AdminUserRecord,
} from '../repositories/adminUser.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 12;

function mapAdminUser(user: AdminUserRecord): AdminUserSummary {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    roles: user.roles.map((ur) => ({
      id: ur.role.id,
      code: ur.role.code,
      name: ur.role.name,
    })),
  };
}

export class AdminUserService {
  async listUsers(query: {
    page: number;
    limit: number;
    search?: string;
    status?: UserStatus;
    roleCode?: string;
    sortBy?: string;
    sortOrder: 'asc' | 'desc';
  }): Promise<{ users: AdminUserSummary[]; meta: PaginationMeta }> {
    const { items, total } = await adminUserRepository.listUsers(query);
    return {
      users: items.map(mapAdminUser),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async createUser(
    actorUserId: string,
    input: {
      fullName: string;
      email: string;
      phone?: string;
      password: string;
      status: UserStatus;
      roleIds: string[];
    },
    meta: RequestMeta,
  ): Promise<AdminUserSummary> {
    const existing = await adminUserRepository.findUserByEmail(input.email);
    if (existing) {
      throw new AppError('A user with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const roles = await adminUserRepository.findRolesByIds(input.roleIds);
    if (roles.length !== input.roleIds.length) {
      throw new AppError('One or more selected roles do not exist.', 400, 'INVALID_ROLES');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const created = await adminUserRepository.createUser({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone || null,
      passwordHash,
      status: input.status,
      roleIds: roles.map((r) => r.id),
      roleCodes: roles.map((r) => r.code),
    });

    await auditService.log({
      userId: actorUserId,
      action: 'ADMIN_USER_CREATED',
      entityType: 'User',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { assignedRoles: roles.map((r) => r.code) },
    });

    return mapAdminUser(created);
  }

  async updateUser(
    actorUserId: string,
    targetUserId: string,
    input: {
      fullName?: string;
      phone?: string | null;
      status?: UserStatus;
      roleIds?: string[];
    },
    meta: RequestMeta,
  ): Promise<AdminUserSummary> {
    const existing = await adminUserRepository.findUserById(targetUserId);
    if (!existing) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const isTargetSuperAdmin = existing.roles.some(
      (ur) => ur.role.code === ROLE_CODES.SUPER_ADMIN,
    );

    if (actorUserId === targetUserId && input.status && input.status !== 'ACTIVE') {
      throw new AppError(
        'You cannot suspend or deactivate your own account.',
        400,
        'SELF_STATUS_CHANGE_FORBIDDEN',
      );
    }

    let resolvedRoleIds: string[] | undefined;
    if (input.roleIds) {
      const roles = await adminUserRepository.findRolesByIds(input.roleIds);
      if (roles.length !== input.roleIds.length) {
        throw new AppError('One or more selected roles do not exist.', 400, 'INVALID_ROLES');
      }
      const keepsSuperAdmin = roles.some((r) => r.code === ROLE_CODES.SUPER_ADMIN);
      if (isTargetSuperAdmin && !keepsSuperAdmin) {
        if (actorUserId === targetUserId) {
          throw new AppError(
            'You cannot remove your own Super Admin role.',
            400,
            'SELF_ROLE_DEMOTION_FORBIDDEN',
          );
        }
        const activeSuperAdmins = await adminUserRepository.countActiveSuperAdmins();
        if (activeSuperAdmins <= 1) {
          throw new AppError(
            'At least one active Super Admin account must remain.',
            400,
            'LAST_SUPER_ADMIN_REQUIRED',
          );
        }
      }
      resolvedRoleIds = roles.map((r) => r.id);
    }

    if (isTargetSuperAdmin && input.status && input.status !== 'ACTIVE') {
      const activeSuperAdmins = await adminUserRepository.countActiveSuperAdmins();
      if (activeSuperAdmins <= 1) {
        throw new AppError(
          'Cannot deactivate the last active Super Admin account.',
          400,
          'LAST_SUPER_ADMIN_REQUIRED',
        );
      }
    }

    const updated = await adminUserRepository.updateUser(targetUserId, {
      fullName: input.fullName,
      phone: input.phone === '' ? null : input.phone,
      status: input.status,
      roleIds: resolvedRoleIds,
      revokeSessions: input.status === 'SUSPENDED' || input.status === 'DEACTIVATED',
    });

    await auditService.log({
      userId: actorUserId,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'User',
      entityId: targetUserId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        status: input.status,
        rolesUpdated: Boolean(resolvedRoleIds),
      },
    });

    return mapAdminUser(updated);
  }

  async deleteUser(
    actorUserId: string,
    targetUserId: string,
    meta: RequestMeta,
  ): Promise<void> {
    if (actorUserId === targetUserId) {
      throw new AppError('You cannot delete your own account.', 400, 'SELF_DELETE_FORBIDDEN');
    }

    const existing = await adminUserRepository.findUserById(targetUserId);
    if (!existing) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const isSuperAdmin = existing.roles.some((ur) => ur.role.code === ROLE_CODES.SUPER_ADMIN);
    if (isSuperAdmin) {
      const activeSuperAdmins = await adminUserRepository.countActiveSuperAdmins();
      if (activeSuperAdmins <= 1) {
        throw new AppError(
          'Cannot delete the last active Super Admin account.',
          400,
          'LAST_SUPER_ADMIN_REQUIRED',
        );
      }
    }

    await adminUserRepository.softDeleteUser(targetUserId);

    await auditService.log({
      userId: actorUserId,
      action: 'ADMIN_USER_DELETED',
      entityType: 'User',
      entityId: targetUserId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async listPermissions(): Promise<PermissionSummary[]> {
    const perms = await adminUserRepository.listPermissions();
    return perms.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      module: p.module,
      description: p.description,
    }));
  }

  async listRoles(): Promise<RoleSummary[]> {
    const roles = await adminUserRepository.listRoles();
    return roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      userCount: r._count.users,
      permissions: r.permissions.map((rp) => rp.permission.code),
    }));
  }

  async createRole(
    actorUserId: string,
    input: {
      code: string;
      name: string;
      description?: string;
      permissionCodes: string[];
    },
    meta: RequestMeta,
  ): Promise<RoleSummary> {
    const existing = await adminUserRepository.findRoleByCode(input.code);
    if (existing) {
      throw new AppError('A role with this code already exists.', 409, 'ROLE_EXISTS');
    }

    const permissions = await adminUserRepository.findPermissionsByCodes(input.permissionCodes);
    if (permissions.length !== input.permissionCodes.length) {
      throw new AppError('One or more permissions are invalid.', 400, 'INVALID_PERMISSIONS');
    }

    const role = await adminUserRepository.createRole({
      code: input.code,
      name: input.name,
      description: input.description || null,
      permissionIds: permissions.map((p) => p.id),
    });

    await auditService.log({
      userId: actorUserId,
      action: 'ADMIN_ROLE_CREATED',
      entityType: 'Role',
      entityId: role.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { code: role.code, permissions: input.permissionCodes },
    });

    return {
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      userCount: role._count.users,
      permissions: role.permissions.map((rp) => rp.permission.code),
    };
  }

  async updateRole(
    actorUserId: string,
    roleId: string,
    input: {
      name?: string;
      description?: string | null;
      permissionCodes?: string[];
    },
    meta: RequestMeta,
  ): Promise<RoleSummary> {
    const existing = await adminUserRepository.findRoleById(roleId);
    if (!existing) {
      throw new AppError('Role not found.', 404, 'ROLE_NOT_FOUND');
    }

    if (existing.code === ROLE_CODES.SUPER_ADMIN && input.permissionCodes) {
      throw new AppError(
        'Super Admin permissions cannot be restricted.',
        400,
        'SUPER_ADMIN_IMMUTABLE',
      );
    }

    let permissionIds: string[] | undefined;
    if (input.permissionCodes) {
      const permissions = await adminUserRepository.findPermissionsByCodes(input.permissionCodes);
      if (permissions.length !== input.permissionCodes.length) {
        throw new AppError('One or more permissions are invalid.', 400, 'INVALID_PERMISSIONS');
      }
      permissionIds = permissions.map((p) => p.id);
    }

    const updated = await adminUserRepository.updateRole(roleId, {
      name: input.name,
      description: input.description,
      permissionIds,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'ADMIN_ROLE_UPDATED',
      entityType: 'Role',
      entityId: roleId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      description: updated.description,
      isSystem: updated.isSystem,
      userCount: updated._count.users,
      permissions: updated.permissions.map((rp) => rp.permission.code),
    };
  }

  async deleteRole(actorUserId: string, roleId: string, meta: RequestMeta): Promise<void> {
    const existing = await adminUserRepository.findRoleById(roleId);
    if (!existing) {
      throw new AppError('Role not found.', 404, 'ROLE_NOT_FOUND');
    }

    if (existing.isSystem) {
      throw new AppError('System roles cannot be deleted.', 400, 'SYSTEM_ROLE_PROTECTED');
    }

    if (existing._count.users > 0) {
      throw new AppError(
        'Reassign users before deleting this role.',
        400,
        'ROLE_IN_USE',
      );
    }

    await adminUserRepository.deleteRole(roleId);

    await auditService.log({
      userId: actorUserId,
      action: 'ADMIN_ROLE_DELETED',
      entityType: 'Role',
      entityId: roleId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export const adminUserService = new AdminUserService();
