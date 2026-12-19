import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { adminUserRepository } from '../src/repositories/adminUser.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { hashToken } from '../src/utils/crypto.js';
import { signAccessToken, signRefreshToken } from '../src/utils/jwt.js';

function makeUser(overrides?: Partial<UserWithAuthContext>): UserWithAuthContext {
  const roleCode = overrides?.roles?.[0]?.role.code ?? ROLE_CODES.STUDENT;
  const permCodes =
    roleCode === ROLE_CODES.SUPER_ADMIN
      ? Object.values(PERMISSIONS)
      : roleCode === ROLE_CODES.ADMIN
        ? [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.COURSES_MANAGE]
        : [];

  return {
    id: 'user-1',
    fullName: 'Test Student',
    email: 'student@example.com',
    phone: '+919876543210',
    passwordHash: bcrypt.hashSync('Password1', 6),
    avatarUrl: null,
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
    lastLoginAt: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    roles: [
      {
        id: 'ur-1',
        userId: 'user-1',
        roleId: 'role-1',
        createdAt: new Date(),
        role: {
          id: 'role-1',
          code: roleCode,
          name: roleCode,
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: permCodes.map((code, idx) => ({
            id: `rp-${idx}`,
            roleId: 'role-1',
            permissionId: `perm-${idx}`,
            createdAt: new Date(),
            permission: {
              id: `perm-${idx}`,
              code,
              name: code,
              module: 'core',
              description: null,
              createdAt: new Date(),
            },
          })),
        },
      },
    ],
    studentProfile: {
      id: 'sp-1',
      userId: 'user-1',
      classGrade: 'Class 12',
      academicSession: '2026-27',
      board: 'CBSE',
      schoolName: null,
      city: null,
      state: null,
      displayName: 'Test Student',
      termsAcceptedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    ...overrides,
  };
}

function extractCookieValue(setCookieHeader: string[] | string | undefined, name: string): string | null {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  for (const cookie of list) {
    const [pair] = cookie.split(';');
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    const val = pair.slice(eqIndex + 1).trim();
    if (key === name) return decodeURIComponent(val);
  }
  return null;
}

describe('Phase 2 Authentication & RBAC API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({} as never);
    vi.spyOn(emailDispatchService, 'queueEmail').mockResolvedValue();
  });

  it('registers a new student and prevents duplicate email registration', async () => {
    const app = createApp();
    vi.spyOn(authRepository, 'getSettingValue').mockResolvedValue(true);
    const findEmailSpy = vi
      .spyOn(authRepository, 'findUserByEmail')
      .mockResolvedValueOnce(null);
    vi.spyOn(authRepository, 'findUserByPhone').mockResolvedValueOnce(null);
    vi.spyOn(authRepository, 'createStudentWithVerification').mockResolvedValueOnce(
      makeUser({ status: 'PENDING_VERIFICATION', emailVerifiedAt: null }),
    );

    const payload = {
      fullName: 'Test Student',
      email: 'student@example.com',
      phone: '+919876543210',
      password: 'Password1',
      confirmPassword: 'Password1',
      classGrade: 'Class 12',
      academicSession: '2026-27',
      board: 'CBSE',
      termsAccepted: true,
    };

    const res1 = await request(app).post('/api/v1/auth/register').send(payload);
    expect(res1.status).toBe(201);
    expect(res1.body.data.verificationRequired).toBe(true);

    findEmailSpy.mockResolvedValueOnce(makeUser());
    const res2 = await request(app).post('/api/v1/auth/register').send(payload);
    expect(res2.status).toBe(409);
    expect(res2.body.code).toBe('EMAIL_EXISTS');
  });

  it('verifies email with valid token and rejects expired verification tokens', async () => {
    const app = createApp();
    const rawToken = 'valid-verification-token-123456';
    const user = makeUser({ status: 'PENDING_VERIFICATION', emailVerifiedAt: null });

    vi.spyOn(authRepository, 'findValidVerificationByTokenHash').mockResolvedValueOnce({
      id: 'vt-1',
      userId: user.id,
      tokenHash: hashToken(rawToken),
      otpCode: '123456',
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      createdAt: new Date(),
      user,
    } as never);
    vi.spyOn(authRepository, 'consumeEmailVerification').mockResolvedValueOnce();

    const okRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: rawToken });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.verified).toBe(true);

    vi.spyOn(authRepository, 'findValidVerificationByTokenHash').mockResolvedValueOnce({
      id: 'vt-2',
      userId: user.id,
      tokenHash: hashToken('expired-token-1234567890'),
      otpCode: '654321',
      expiresAt: new Date(Date.now() - 10_000),
      usedAt: null,
      createdAt: new Date(),
      user,
    } as never);

    const expiredRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'expired-token-1234567890' });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.code).toBe('INVALID_VERIFICATION_TOKEN');
  });

  it('rejects unverified login, logs in active user with HTTP-only cookies, rotates refresh token, and logs out', async () => {
    const app = createApp();
    const findUserSpy = vi.spyOn(authRepository, 'findUserByEmail');

    findUserSpy.mockResolvedValueOnce(
      makeUser({ status: 'PENDING_VERIFICATION', emailVerifiedAt: null }),
    );
    const unverifiedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'student@example.com', password: 'Password1' });
    expect(unverifiedRes.status).toBe(403);
    expect(unverifiedRes.body.code).toBe('EMAIL_NOT_VERIFIED');

    const activeUser = makeUser();
    findUserSpy.mockResolvedValueOnce(activeUser);
    vi.spyOn(authRepository, 'resetLoginSuccess').mockResolvedValueOnce();
    vi.spyOn(authRepository, 'createSession').mockResolvedValueOnce({} as never);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'student@example.com', password: 'Password1' });
    expect(loginRes.status).toBe(200);
    const accessCookie = extractCookieValue(loginRes.headers['set-cookie'], 'lms_access_token');
    const refreshCookie = extractCookieValue(loginRes.headers['set-cookie'], 'lms_refresh_token');
    const csrfCookie = extractCookieValue(loginRes.headers['set-cookie'], 'lms_csrf_token');
    expect(accessCookie).toBeTruthy();
    expect(refreshCookie).toBeTruthy();
    expect(csrfCookie).toBeTruthy();

    vi.spyOn(authRepository, 'findSessionByRefreshHash').mockResolvedValueOnce({
      id: 'sess-1',
      userId: activeUser.id,
      refreshTokenHash: hashToken(refreshCookie!),
      userAgent: null,
      ipAddress: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
    });
    vi.spyOn(authRepository, 'findUserById').mockResolvedValueOnce(activeUser);
    vi.spyOn(authRepository, 'rotateSessionRefreshToken').mockResolvedValueOnce({} as never);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`lms_refresh_token=${refreshCookie}`]);
    expect(refreshRes.status).toBe(200);
    const rotatedRefresh = extractCookieValue(
      refreshRes.headers['set-cookie'],
      'lms_refresh_token',
    );
    expect(rotatedRefresh).toBeTruthy();
    expect(rotatedRefresh).not.toBe(refreshCookie);

    vi.spyOn(authRepository, 'findSessionById').mockResolvedValueOnce({
      id: 'sess-1',
      userId: activeUser.id,
      refreshTokenHash: hashToken(rotatedRefresh!),
      userAgent: null,
      ipAddress: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
    });
    vi.spyOn(authRepository, 'revokeSession').mockResolvedValueOnce();

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', [`lms_refresh_token=${rotatedRefresh}`]);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.loggedOut).toBe(true);
  });

  it('prevents email enumeration on forgot-password and rejects expired reset tokens', async () => {
    const app = createApp();
    vi.spyOn(authRepository, 'findUserByEmail').mockResolvedValueOnce(null);

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data.requested).toBe(true);

    vi.spyOn(authRepository, 'findPasswordResetByTokenHash').mockResolvedValueOnce({
      id: 'pr-1',
      userId: 'user-1',
      tokenHash: hashToken('expired-reset-token-123456'),
      expiresAt: new Date(Date.now() - 5_000),
      usedAt: null,
      createdAt: new Date(),
      user: makeUser(),
    } as never);

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        token: 'expired-reset-token-123456',
        password: 'NewPassword1',
        confirmPassword: 'NewPassword1',
      });
    expect(resetRes.status).toBe(400);
    expect(resetRes.body.code).toBe('INVALID_RESET_TOKEN');
  });

  it('enforces authentication, CSRF, and RBAC permissions on /api/v1/admin/users', async () => {
    const app = createApp();

    // Unauthenticated
    const unauthRes = await request(app).get('/api/v1/admin/users');
    expect(unauthRes.status).toBe(401);

    // Authenticated Student without admin permissions -> 403
    const student = makeUser();
    const studentAccess = signAccessToken(student.id, 'sess-student');
    vi.spyOn(authRepository, 'findSessionById').mockResolvedValueOnce({
      id: 'sess-student',
      userId: student.id,
      refreshTokenHash: 'h1',
      userAgent: null,
      ipAddress: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
    });
    vi.spyOn(authRepository, 'findUserById').mockResolvedValueOnce(student);

    const forbiddenRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Cookie', [`lms_access_token=${studentAccess}`]);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.code).toBe('FORBIDDEN');

    // Super Admin with valid session -> 200 GET, CSRF check on POST
    const superAdmin = makeUser({
      id: 'admin-1',
      email: 'admin@lmsplatform.local',
      roles: [
        {
          id: 'ur-admin',
          userId: 'admin-1',
          roleId: 'role-sa',
          createdAt: new Date(),
          role: {
            id: 'role-sa',
            code: ROLE_CODES.SUPER_ADMIN,
            name: 'Super Admin',
            description: null,
            isSystem: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            permissions: [],
          },
        },
      ],
    });
    const adminAccess = signAccessToken(superAdmin.id, 'sess-admin');
    vi.spyOn(authRepository, 'findSessionById').mockResolvedValue({
      id: 'sess-admin',
      userId: superAdmin.id,
      refreshTokenHash: hashToken(signRefreshToken(superAdmin.id, 'sess-admin')),
      userAgent: null,
      ipAddress: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
    });
    vi.spyOn(authRepository, 'findUserById').mockResolvedValue(superAdmin);
    vi.spyOn(adminUserRepository, 'listUsers').mockResolvedValueOnce({
      items: [],
      total: 0,
    });

    const okGet = await request(app)
      .get('/api/v1/admin/users')
      .set('Cookie', [`lms_access_token=${adminAccess}`]);
    expect(okGet.status).toBe(200);

    const missingCsrf = await request(app)
      .post('/api/v1/admin/roles')
      .set('Cookie', [`lms_access_token=${adminAccess}`])
      .send({ code: 'EDITOR', name: 'Editor', permissionCodes: [] });
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.body.code).toBe('CSRF_INVALID');
  });
});
