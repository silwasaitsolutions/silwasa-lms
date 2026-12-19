import type { Prisma, UserStatus } from '@prisma/client';
import { ROLE_CODES } from '@lms/shared';
import { prisma } from '../config/database.js';

const adminUserInclude = {
  roles: {
    include: {
      role: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.UserInclude;

export type AdminUserRecord = Prisma.UserGetPayload<{
  include: typeof adminUserInclude;
}>;

export class AdminUserRepository {
  async listUsers(params: {
    page: number;
    limit: number;
    search?: string;
    status?: UserStatus;
    roleCode?: string;
    sortBy?: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.roleCode
        ? {
            roles: {
              some: {
                role: { code: params.roleCode },
              },
            },
          }
        : {}),
      ...(params.search
        ? {
            OR: [
              { fullName: { contains: params.search } },
              { email: { contains: params.search } },
              { phone: { contains: params.search } },
            ],
          }
        : {}),
    };

    const allowedSortFields = new Set(['createdAt', 'fullName', 'email', 'lastLoginAt']);
    const orderByField =
      params.sortBy && allowedSortFields.has(params.sortBy) ? params.sortBy : 'createdAt';

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: adminUserInclude,
        orderBy: { [orderByField]: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total };
  }

  async findUserById(id: string): Promise<AdminUserRecord | null> {
    return prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: adminUserInclude,
    });
  }

  async findUserByEmail(email: string): Promise<{ id: string } | null> {
    return prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true },
    });
  }

  async countActiveSuperAdmins(): Promise<number> {
    return prisma.user.count({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        roles: {
          some: {
            role: { code: ROLE_CODES.SUPER_ADMIN },
          },
        },
      },
    });
  }

  async findRolesByIds(roleIds: string[]) {
    return prisma.role.findMany({
      where: { id: { in: roleIds } },
    });
  }

  async createUser(input: {
    fullName: string;
    email: string;
    phone: string | null;
    passwordHash: string;
    status: UserStatus;
    roleIds: string[];
    roleCodes: string[];
  }): Promise<AdminUserRecord> {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          passwordHash: input.passwordHash,
          status: input.status,
          emailVerifiedAt: input.status === 'ACTIVE' ? new Date() : null,
          roles: {
            create: input.roleIds.map((roleId) => ({ roleId })),
          },
          ...(input.roleCodes.includes(ROLE_CODES.STUDENT)
            ? {
                studentProfile: {
                  create: {
                    displayName: input.fullName,
                  },
                },
              }
            : {}),
          ...(input.roleCodes.includes(ROLE_CODES.INSTRUCTOR)
            ? {
                instructorProfile: {
                  create: {
                    isActive: true,
                  },
                },
              }
            : {}),
        },
        include: adminUserInclude,
      });

      return user;
    });
  }

  async updateUser(
    id: string,
    input: {
      fullName?: string;
      phone?: string | null;
      status?: UserStatus;
      roleIds?: string[];
      revokeSessions?: boolean;
    },
  ): Promise<AdminUserRecord> {
    return prisma.$transaction(async (tx) => {
      if (input.roleIds) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: input.roleIds.map((roleId) => ({ userId: id, roleId })),
        });
      }

      if (input.revokeSessions) {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return tx.user.update({
        where: { id },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
        include: adminUserInclude,
      });
    });
  }

  async softDeleteUser(id: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.user.update({
        where: { id },
        data: {
          status: 'DEACTIVATED',
          deletedAt: new Date(),
        },
      });
    });
  }

  async listPermissions() {
    return prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });
  }

  async listRoles() {
    return prisma.role.findMany({
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
        _count: {
          select: { users: true },
        },
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
  }

  async findRoleById(id: string) {
    return prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });
  }

  async findRoleByCode(code: string) {
    return prisma.role.findUnique({ where: { code } });
  }

  async findPermissionsByCodes(codes: string[]) {
    return prisma.permission.findMany({
      where: { code: { in: codes } },
    });
  }

  async createRole(input: {
    code: string;
    name: string;
    description: string | null;
    permissionIds: string[];
  }) {
    return prisma.role.create({
      data: {
        code: input.code,
        name: input.name,
        description: input.description,
        isSystem: false,
        permissions: {
          create: input.permissionIds.map((permissionId) => ({ permissionId })),
        },
      },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
    });
  }

  async updateRole(
    id: string,
    input: {
      name?: string;
      description?: string | null;
      permissionIds?: string[];
    },
  ) {
    return prisma.$transaction(async (tx) => {
      if (input.permissionIds) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (input.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: input.permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
          });
        }
      }

      return tx.role.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
        },
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
      });
    });
  }

  async deleteRole(id: string): Promise<void> {
    await prisma.role.delete({ where: { id } });
  }
}

export const adminUserRepository = new AdminUserRepository();
