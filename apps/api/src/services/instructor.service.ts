import bcrypt from 'bcryptjs';
import type { InstructorSummary } from '@lms/shared';
import type { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { authRepository } from '../repositories/auth.repository.js';
import { instructorRepository } from '../repositories/instructor.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 12;

function mapInstructor(
  row: NonNullable<Awaited<ReturnType<typeof instructorRepository.findById>>>,
): InstructorSummary {
  return {
    id: row.id,
    userId: row.userId,
    fullName: row.user.fullName,
    email: row.user.email,
    avatarUrl: row.user.avatarUrl,
    headline: row.headline,
    bio: row.bio,
    socialLinks:
      typeof row.socialLinks === 'object' && row.socialLinks !== null
        ? (row.socialLinks as Record<string, string>)
        : null,
    isActive: row.isActive,
    courseCount: row._count.courses,
    testSeriesCount: row._count.testSeries,
  };
}

export class InstructorService {
  async listInstructors(): Promise<InstructorSummary[]> {
    const rows = await instructorRepository.listInstructors();
    return rows.map(mapInstructor);
  }

  async createInstructor(
    actorUserId: string,
    input: {
      userId?: string;
      fullName?: string;
      email?: string;
      password?: string;
      headline?: string | null;
      bio?: string | null;
      socialLinks?: Record<string, string> | null;
      isActive: boolean;
    },
    meta: RequestMeta,
  ): Promise<InstructorSummary> {
    if (input.userId) {
      const existingProfile = await instructorRepository.findByUserId(input.userId);
      if (existingProfile) {
        throw new AppError(
          'This user already has an instructor profile.',
          409,
          'INSTRUCTOR_EXISTS',
        );
      }
      const user = await authRepository.findUserById(input.userId);
      if (!user) {
        throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
      }

      const created = await instructorRepository.createForExistingUser({
        userId: input.userId,
        headline: input.headline ?? null,
        bio: input.bio ?? null,
        socialLinks: (input.socialLinks ?? undefined) as Prisma.InputJsonValue | undefined,
        isActive: input.isActive,
      });

      await auditService.log({
        userId: actorUserId,
        action: 'INSTRUCTOR_CREATED',
        entityType: 'InstructorProfile',
        entityId: created.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return mapInstructor(created);
    }

    if (!input.fullName || !input.email || !input.password) {
      throw new AppError(
        'Provide either an existing userId or fullName, email, and password.',
        400,
        'INSTRUCTOR_INPUT_REQUIRED',
      );
    }

    const existingEmail = await authRepository.findUserByEmail(input.email);
    if (existingEmail) {
      throw new AppError('A user with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const created = await instructorRepository.createWithNewUser({
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      headline: input.headline ?? null,
      bio: input.bio ?? null,
      socialLinks: (input.socialLinks ?? undefined) as Prisma.InputJsonValue | undefined,
      isActive: input.isActive,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'INSTRUCTOR_CREATED',
      entityType: 'InstructorProfile',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapInstructor(created);
  }

  async updateInstructor(
    actorUserId: string,
    id: string,
    input: {
      headline?: string | null;
      bio?: string | null;
      socialLinks?: Record<string, string> | null;
      isActive?: boolean;
    },
    meta: RequestMeta,
  ): Promise<InstructorSummary> {
    const existing = await instructorRepository.findById(id);
    if (!existing) {
      throw new AppError('Instructor profile not found.', 404, 'INSTRUCTOR_NOT_FOUND');
    }

    const updated = await instructorRepository.updateInstructor(id, {
      headline: input.headline,
      bio: input.bio,
      socialLinks:
        input.socialLinks === undefined
          ? undefined
          : ((input.socialLinks ?? {}) as Prisma.InputJsonValue),
      isActive: input.isActive,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'INSTRUCTOR_UPDATED',
      entityType: 'InstructorProfile',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapInstructor(updated);
  }
}

export const instructorService = new InstructorService();
