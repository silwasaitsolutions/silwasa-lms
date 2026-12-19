import { ROLE_CODES } from '@lms/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

const instructorInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      avatarUrl: true,
      deletedAt: true,
    },
  },
  _count: {
    select: {
      courses: true,
      testSeries: true,
    },
  },
} satisfies Prisma.InstructorProfileInclude;

export class InstructorRepository {
  async listInstructors() {
    return prisma.instructorProfile.findMany({
      where: {
        user: { deletedAt: null },
      },
      include: instructorInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    return prisma.instructorProfile.findUnique({
      where: { id },
      include: instructorInclude,
    });
  }

  async findByUserId(userId: string) {
    return prisma.instructorProfile.findUnique({
      where: { userId },
      include: instructorInclude,
    });
  }

  async createForExistingUser(input: {
    userId: string;
    headline: string | null;
    bio: string | null;
    socialLinks: Prisma.InputJsonValue | undefined;
    isActive: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.findUnique({ where: { code: ROLE_CODES.INSTRUCTOR } });
      if (role) {
        await tx.userRole.upsert({
          where: { userId_roleId: { userId: input.userId, roleId: role.id } },
          update: {},
          create: { userId: input.userId, roleId: role.id },
        });
      }

      return tx.instructorProfile.create({
        data: {
          userId: input.userId,
          headline: input.headline,
          bio: input.bio,
          socialLinks: input.socialLinks,
          isActive: input.isActive,
        },
        include: instructorInclude,
      });
    });
  }

  async createWithNewUser(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    headline: string | null;
    bio: string | null;
    socialLinks: Prisma.InputJsonValue | undefined;
    isActive: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { code: ROLE_CODES.INSTRUCTOR } });
      const user = await tx.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          passwordHash: input.passwordHash,
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          roles: {
            create: { roleId: role.id },
          },
        },
      });

      return tx.instructorProfile.create({
        data: {
          userId: user.id,
          headline: input.headline,
          bio: input.bio,
          socialLinks: input.socialLinks,
          isActive: input.isActive,
        },
        include: instructorInclude,
      });
    });
  }

  async updateInstructor(
    id: string,
    data: {
      headline?: string | null;
      bio?: string | null;
      socialLinks?: Prisma.InputJsonValue;
      isActive?: boolean;
    },
  ) {
    return prisma.instructorProfile.update({
      where: { id },
      data,
      include: instructorInclude,
    });
  }
}

export const instructorRepository = new InstructorRepository();
