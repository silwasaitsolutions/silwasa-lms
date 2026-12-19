import { Prisma, UserStatus } from '@prisma/client';
import { ROLE_CODES } from '@lms/shared';
import { prisma } from '../config/database.js';

const userAuthInclude = {
  roles: {
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  },
  studentProfile: true,
} satisfies Prisma.UserInclude;

export type UserWithAuthContext = Prisma.UserGetPayload<{
  include: typeof userAuthInclude;
}>;

export class AuthRepository {
  async getSettingValue(key: string): Promise<unknown> {
    const row = await prisma.siteSetting.findUnique({ where: { key } });
    return row?.value ?? null;
  }

  async findUserByEmail(email: string): Promise<UserWithAuthContext | null> {
    return prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: userAuthInclude,
    });
  }

  async findUserById(id: string): Promise<UserWithAuthContext | null> {
    return prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: userAuthInclude,
    });
  }

  async findUserByPhone(phone: string): Promise<{ id: string } | null> {
    return prisma.user.findFirst({
      where: { phone, deletedAt: null },
      select: { id: true },
    });
  }

  async createStudentWithVerification(input: {
    fullName: string;
    email: string;
    phone: string;
    passwordHash: string;
    classGrade: string;
    academicSession: string;
    board: string;
    schoolName?: string;
    city?: string;
    state?: string;
    tokenHash: string;
    otpCode: string;
    tokenExpiresAt: Date;
  }): Promise<UserWithAuthContext> {
    return prisma.$transaction(async (tx) => {
      const studentRole = await tx.role.findUnique({
        where: { code: ROLE_CODES.STUDENT },
      });
      if (!studentRole) {
        throw new Error('STUDENT role is not seeded in database');
      }

      const created = await tx.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          passwordHash: input.passwordHash,
          status: UserStatus.PENDING_VERIFICATION,
          roles: {
            create: {
              roleId: studentRole.id,
            },
          },
          studentProfile: {
            create: {
              classGrade: input.classGrade,
              academicSession: input.academicSession,
              board: input.board,
              schoolName: input.schoolName || null,
              city: input.city || null,
              state: input.state || null,
              displayName: input.fullName,
              termsAcceptedAt: new Date(),
            },
          },
          emailVerificationTokens: {
            create: {
              tokenHash: input.tokenHash,
              otpCode: input.otpCode,
              expiresAt: input.tokenExpiresAt,
            },
          },
        },
        include: userAuthInclude,
      });

      return created;
    });
  }

  async replaceVerificationToken(input: {
    userId: string;
    tokenHash: string;
    otpCode: string;
    expiresAt: Date;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId: input.userId, usedAt: null },
        data: { usedAt: new Date() },
      });

      return tx.emailVerificationToken.create({
        data: {
          userId: input.userId,
          tokenHash: input.tokenHash,
          otpCode: input.otpCode,
          expiresAt: input.expiresAt,
        },
      });
    });
  }

  async findValidVerificationByTokenHash(tokenHash: string) {
    return prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async findLatestVerificationByEmailAndOtp(email: string, otpCode: string) {
    return prisma.emailVerificationToken.findFirst({
      where: {
        otpCode,
        usedAt: null,
        user: {
          email,
          deletedAt: null,
        },
      },
      orderBy: { createdAt: 'desc' },
      include: { user: true },
    });
  }

  async consumeEmailVerification(tokenId: string, userId: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.update({
        where: { id: tokenId },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
        },
      });
    });
  }

  async recordFailedLogin(userId: string, attempts: number, lockedUntil: Date | null): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil,
      },
    });
  }

  async resetLoginSuccess(userId: string): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });
  }

  async createSession(input: {
    id: string;
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }) {
    return prisma.session.create({
      data: input,
    });
  }

  async findSessionById(sessionId: string) {
    return prisma.session.findUnique({
      where: { id: sessionId },
    });
  }

  async findSessionByRefreshHash(refreshTokenHash: string) {
    return prisma.session.findUnique({
      where: { refreshTokenHash },
    });
  }

  async rotateSessionRefreshToken(
    sessionId: string,
    nextRefreshTokenHash: string,
    nextExpiresAt: Date,
  ) {
    return prisma.session.update({
      where: { id: sessionId },
      data: {
        refreshTokenHash: nextRefreshTokenHash,
        expiresAt: nextExpiresAt,
      },
    });
  }

  async revokeSession(sessionId: string): Promise<void> {
    await prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
    await prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  }

  async listActiveSessions(userId: string) {
    return prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPasswordResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: input.userId, usedAt: null },
        data: { usedAt: new Date() },
      });

      return tx.passwordResetToken.create({
        data: input,
      });
    });
  }

  async findPasswordResetByTokenHash(tokenHash: string) {
    return prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async consumePasswordReset(tokenId: string, userId: string, passwordHash: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: tokenId },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async updatePasswordAndRevokeOthers(
    userId: string,
    passwordHash: string,
    currentSessionId: string,
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });
      await tx.session.updateMany({
        where: {
          userId,
          revokedAt: null,
          id: { not: currentSessionId },
        },
        data: { revokedAt: new Date() },
      });
    });
  }
}

export const authRepository = new AuthRepository();
