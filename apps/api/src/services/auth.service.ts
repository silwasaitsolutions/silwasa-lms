import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { AuthSessionInfo, AuthUser } from '@lms/shared';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  authRepository,
  type UserWithAuthContext,
} from '../repositories/auth.repository.js';
import { generateRandomToken, hashToken } from '../utils/crypto.js';
import {
  REFRESH_TOKEN_TTL_SECONDS,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { auditService } from './audit.service.js';
import { emailDispatchService } from './emailDispatch.service.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

function generateNumericOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function mapAuthUser(user: UserWithAuthContext): AuthUser {
  const roleCodes = user.roles.map((ur) => ur.role.code);
  const permissionSet = new Set<string>();
  for (const ur of user.roles) {
    for (const rp of ur.role.permissions) {
      permissionSet.add(rp.permission.code);
    }
  }

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    roles: roleCodes,
    permissions: Array.from(permissionSet),
    studentProfile: user.studentProfile
      ? {
          id: user.studentProfile.id,
          classGrade: user.studentProfile.classGrade,
          academicSession: user.studentProfile.academicSession,
          board: user.studentProfile.board,
          schoolName: user.studentProfile.schoolName,
          city: user.studentProfile.city,
          state: user.studentProfile.state,
          displayName: user.studentProfile.displayName,
        }
      : null,
  };
}

export type RequestMeta = {
  ipAddress: string | null;
  userAgent: string | null;
};

export class AuthService {
  async registerStudent(
    input: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      classGrade: string;
      academicSession: string;
      board: string;
      schoolName?: string;
      city?: string;
      state?: string;
    },
    meta: RequestMeta,
  ): Promise<{ user: AuthUser; verificationRequired: boolean }> {
    const registrationEnabled = await authRepository.getSettingValue('system.registrationEnabled');
    if (registrationEnabled === false) {
      throw new AppError(
        'Student registration is currently disabled by the administrator.',
        403,
        'REGISTRATION_DISABLED',
      );
    }

    const existingEmail = await authRepository.findUserByEmail(input.email);
    if (existingEmail) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const allowDuplicatePhone = await authRepository.getSettingValue('system.allowDuplicatePhone');
    if (allowDuplicatePhone !== true) {
      const existingPhone = await authRepository.findUserByPhone(input.phone);
      if (existingPhone) {
        throw new AppError(
          'An account with this phone number already exists.',
          409,
          'PHONE_EXISTS',
        );
      }
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const otpCode = generateNumericOtp();
    const tokenExpiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

    const created = await authRepository.createStudentWithVerification({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      classGrade: input.classGrade,
      academicSession: input.academicSession,
      board: input.board,
      schoolName: input.schoolName,
      city: input.city,
      state: input.state,
      tokenHash,
      otpCode,
      tokenExpiresAt,
    });

    await emailDispatchService.queueEmail({
      templateCode: 'email_verification',
      toEmail: created.email,
      subject: 'Verify your email address',
      previewText: `${env.FRONTEND_URL}/verify-email?token=${rawToken}`,
      variables: {
        student_name: input.fullName,
        student_email: created.email,
        verification_link: `${env.FRONTEND_URL}/verify-email?token=${rawToken}`,
        otp_code: otpCode,
      },
    });

    await auditService.log({
      userId: created.id,
      action: 'AUTH_REGISTER_STUDENT',
      entityType: 'User',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: mapAuthUser(created),
      verificationRequired: true,
    };
  }

  async verifyEmail(
    input: { token: string } | { email: string; otp: string },
    meta: RequestMeta,
  ): Promise<{ verified: true }> {
    const record =
      'token' in input
        ? await authRepository.findValidVerificationByTokenHash(hashToken(input.token))
        : await authRepository.findLatestVerificationByEmailAndOtp(input.email, input.otp);

    if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
      throw new AppError(
        'Verification link or OTP is invalid or has expired.',
        400,
        'INVALID_VERIFICATION_TOKEN',
      );
    }

    if (record.user.status === 'SUSPENDED' || record.user.status === 'DEACTIVATED') {
      throw new AppError('This account cannot be verified.', 403, 'ACCOUNT_SUSPENDED');
    }

    await authRepository.consumeEmailVerification(record.id, record.userId);

    await auditService.log({
      userId: record.userId,
      action: 'AUTH_EMAIL_VERIFIED',
      entityType: 'User',
      entityId: record.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { verified: true };
  }

  async resendVerification(email: string, meta: RequestMeta): Promise<void> {
    const user = await authRepository.findUserByEmail(email);
    if (!user || user.status !== 'PENDING_VERIFICATION') {
      return;
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const otpCode = generateNumericOtp();
    const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

    await authRepository.replaceVerificationToken({
      userId: user.id,
      tokenHash,
      otpCode,
      expiresAt,
    });

    await emailDispatchService.queueEmail({
      templateCode: 'email_verification',
      toEmail: user.email,
      subject: 'Verify your email address',
      previewText: `${env.FRONTEND_URL}/verify-email?token=${rawToken}`,
      variables: {
        student_name: user.fullName,
        student_email: user.email,
        verification_link: `${env.FRONTEND_URL}/verify-email?token=${rawToken}`,
        otp_code: otpCode,
      },
    });

    await auditService.log({
      userId: user.id,
      action: 'AUTH_RESEND_VERIFICATION',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async login(
    input: { email: string; password: string },
    meta: RequestMeta,
  ): Promise<{ user: AuthUser; accessToken: string; refreshToken: string; sessionId: string }> {
    const user = await authRepository.findUserByEmail(input.email);
    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(
        'Too many failed login attempts. Please try again later.',
        423,
        'ACCOUNT_LOCKED',
      );
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const lockedUntil =
        nextAttempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_DURATION_MS) : null;
      await authRepository.recordFailedLogin(user.id, nextAttempts, lockedUntil);

      await auditService.log({
        userId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { attempts: nextAttempts, locked: Boolean(lockedUntil) },
      });

      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'PENDING_VERIFICATION') {
      throw new AppError(
        'Please verify your email address before logging in.',
        403,
        'EMAIL_NOT_VERIFIED',
      );
    }

    if (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      throw new AppError(
        'Your account has been suspended or deactivated. Contact support.',
        403,
        'ACCOUNT_SUSPENDED',
      );
    }

    await authRepository.resetLoginSuccess(user.id);

    const sessionId = crypto.randomUUID();
    const accessToken = signAccessToken(user.id, sessionId);
    const refreshToken = signRefreshToken(user.id, sessionId);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

    await authRepository.createSession({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    });

    await auditService.log({
      userId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'Session',
      entityId: sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: mapAuthUser(user),
      accessToken,
      refreshToken,
      sessionId,
    };
  }

  async refreshSession(
    rawRefreshToken: string,
    meta: RequestMeta,
  ): Promise<{ user: AuthUser; accessToken: string; refreshToken: string }> {
    let payload: ReturnType<typeof verifyRefreshToken>;
    try {
      payload = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token.', 401, 'INVALID_REFRESH_TOKEN');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const sessionByHash = await authRepository.findSessionByRefreshHash(tokenHash);
    if (!sessionByHash) {
      // Possible token reuse after rotation; check session ID
      const sessionById = await authRepository.findSessionById(payload.sid);
      if (sessionById) {
        await authRepository.revokeAllUserSessions(sessionById.userId);
        await auditService.log({
          userId: sessionById.userId,
          action: 'AUTH_REFRESH_TOKEN_REUSE_DETECTED',
          entityType: 'Session',
          entityId: sessionById.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }
      throw new AppError('Refresh token reuse or invalid session.', 401, 'TOKEN_REUSE_DETECTED');
    }

    if (sessionByHash.revokedAt !== null || sessionByHash.expiresAt <= new Date()) {
      await authRepository.revokeAllUserSessions(sessionByHash.userId);
      throw new AppError('Session has expired or been revoked.', 401, 'SESSION_REVOKED');
    }

    const user = await authRepository.findUserById(sessionByHash.userId);
    if (!user || user.status !== 'ACTIVE') {
      await authRepository.revokeSession(sessionByHash.id);
      throw new AppError('Account is not active.', 403, 'ACCOUNT_INACTIVE');
    }

    const nextAccessToken = signAccessToken(user.id, sessionByHash.id);
    const nextRefreshToken = signRefreshToken(user.id, sessionByHash.id);
    const nextExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

    await authRepository.rotateSessionRefreshToken(
      sessionByHash.id,
      hashToken(nextRefreshToken),
      nextExpiresAt,
    );

    return {
      user: mapAuthUser(user),
      accessToken: nextAccessToken,
      refreshToken: nextRefreshToken,
    };
  }

  async logout(
    sessionId: string | undefined,
    rawRefreshToken: string | undefined,
    meta: RequestMeta,
  ): Promise<void> {
    let targetSessionId = sessionId;
    let userId: string | null = null;

    if (!targetSessionId && rawRefreshToken) {
      try {
        const decoded = verifyRefreshToken(rawRefreshToken);
        targetSessionId = decoded.sid;
        userId = decoded.sub;
      } catch {
        // Ignore invalid token on logout
      }
    }

    if (targetSessionId) {
      const session = await authRepository.findSessionById(targetSessionId);
      if (session) {
        userId = session.userId;
        await authRepository.revokeSession(targetSessionId);
      }
    }

    if (userId) {
      await auditService.log({
        userId,
        action: 'AUTH_LOGOUT',
        entityType: 'Session',
        entityId: targetSessionId ?? null,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }
  }

  async requestPasswordReset(email: string, meta: RequestMeta): Promise<void> {
    const user = await authRepository.findUserByEmail(email);
    if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      return;
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS);

    await authRepository.createPasswordResetToken({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    await emailDispatchService.queueEmail({
      templateCode: 'password_reset',
      toEmail: user.email,
      subject: 'Reset your password',
      previewText: `${env.FRONTEND_URL}/reset-password?token=${rawToken}`,
      variables: {
        student_name: user.fullName,
        student_email: user.email,
        reset_link: `${env.FRONTEND_URL}/reset-password?token=${rawToken}`,
      },
    });

    await auditService.log({
      userId: user.id,
      action: 'AUTH_FORGOT_PASSWORD_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async resetPassword(
    input: { token: string; password: string },
    meta: RequestMeta,
  ): Promise<void> {
    const record = await authRepository.findPasswordResetByTokenHash(hashToken(input.token));
    if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
      throw new AppError(
        'Password reset token is invalid or has expired.',
        400,
        'INVALID_RESET_TOKEN',
      );
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    await authRepository.consumePasswordReset(record.id, record.userId, passwordHash);

    await auditService.log({
      userId: record.userId,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'User',
      entityId: record.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async changePassword(
    userId: string,
    sessionId: string,
    input: { currentPassword: string; newPassword: string },
    meta: RequestMeta,
  ): Promise<void> {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect.', 400, 'INVALID_CURRENT_PASSWORD');
    }

    const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await authRepository.updatePasswordAndRevokeOthers(user.id, passwordHash, sessionId);

    await auditService.log({
      userId: user.id,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async listUserSessions(userId: string, currentSessionId: string): Promise<AuthSessionInfo[]> {
    const sessions = await authRepository.listActiveSessions(userId);
    return sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeUserSession(
    userId: string,
    targetSessionId: string,
    meta: RequestMeta,
  ): Promise<void> {
    const session = await authRepository.findSessionById(targetSessionId);
    if (!session || session.userId !== userId) {
      throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    }
    await authRepository.revokeSession(targetSessionId);

    await auditService.log({
      userId,
      action: 'AUTH_SESSION_REVOKED',
      entityType: 'Session',
      entityId: targetSessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export const authService = new AuthService();
