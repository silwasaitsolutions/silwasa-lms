import nodemailer from 'nodemailer';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { emailRepository } from '../src/repositories/email.repository.js';
import { renderTemplateString } from '../src/services/email.service.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { encryptSecret } from '../src/utils/crypto.js';
import { signAccessToken } from '../src/utils/jwt.js';

function makeUser(isAdmin: boolean, id = isAdmin ? 'admin-1' : 'student-1'): UserWithAuthContext {
  return {
    id,
    fullName: isAdmin ? 'Super Admin' : 'Exam Student',
    email: `${id}@example.com`,
    phone: null,
    passwordHash: 'hash',
    avatarUrl: null,
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
    lastLoginAt: new Date(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    studentProfile: null,
    roles: [
      {
        id: 'ur-1',
        userId: id,
        roleId: isAdmin ? 'role-admin' : 'role-stu',
        createdAt: new Date(),
        role: {
          id: isAdmin ? 'role-admin' : 'role-stu',
          code: isAdmin ? ROLE_CODES.SUPER_ADMIN : ROLE_CODES.STUDENT,
          name: isAdmin ? 'Super Admin' : 'Student',
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: isAdmin
            ? [PERMISSIONS.EMAIL_MANAGE].map((code, idx) => ({
                id: `rp-${idx}`,
                roleId: 'role-admin',
                permissionId: `perm-${idx}`,
                createdAt: new Date(),
                permission: {
                  id: `perm-${idx}`,
                  code,
                  name: code,
                  description: null,
                  module: 'email',
                  createdAt: new Date(),
                },
              }))
            : [],
        },
      },
    ],
  };
}

function mockAuth(isAdmin: boolean, userId?: string) {
  const user = makeUser(isAdmin, userId);
  const token = signAccessToken(user.id, `sess-${user.id}`);
  vi.spyOn(authRepository, 'findSessionById').mockResolvedValue({
    id: `sess-${user.id}`,
    userId: user.id,
    refreshTokenHash: 'hash',
    userAgent: null,
    ipAddress: null,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
  });
  vi.spyOn(authRepository, 'findUserById').mockResolvedValue(user);
  return {
    user,
    cookies: [`lms_access_token=${token}`, 'lms_csrf_token=csrf-tok'],
    csrf: 'csrf-tok',
  };
}

describe('Phase 7: SMTP Configuration, Email Templates, Queue Retry & Notifications', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({
      id: 'audit-1',
      userId: null,
      action: 'TEST',
      entityType: 'EmailConfiguration',
      entityId: null,
      ipAddress: null,
      userAgent: null,
      metadata: null,
      createdAt: new Date(),
    });
  });

  it('encrypts SMTP password, never exposes it, and leaves lastTestSuccess null on save', async () => {
    const auth = mockAuth(true);
    let storedEncrypted = '';

    vi.spyOn(emailRepository, 'findEmailConfig').mockResolvedValue(null);
    vi.spyOn(emailRepository, 'upsertEmailConfig').mockImplementation(async (_id, data) => {
      storedEncrypted = data.encryptedPassword;
      return {
        id: 'cfg-1',
        provider: data.provider,
        isEnabled: data.isEnabled,
        host: data.host,
        port: data.port,
        username: data.username,
        encryptedPassword: data.encryptedPassword,
        encryption: data.encryption,
        fromName: data.fromName,
        fromEmail: data.fromEmail,
        replyToEmail: data.replyToEmail,
        lastTestedAt: null,
        lastTestSuccess: null,
        lastTestError: null,
        updatedAt: new Date(),
      };
    });

    const res = await request(app)
      .put('/api/v1/admin/email-config')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        provider: 'BREVO',
        isEnabled: true,
        host: 'smtp-relay.brevo.com',
        port: 587,
        username: 'user@brevo.com',
        password: 'xsmtpsib-secret-smtp-password',
        encryption: 'TLS',
        fromName: 'LMS Academy',
        fromEmail: 'noreply@academy.edu',
        replyToEmail: 'support@academy.edu',
      });

    expect(res.status).toBe(200);
    expect(storedEncrypted).not.toContain('xsmtpsib-secret-smtp-password');
    expect(res.body.data.hasPassword).toBe(true);
    expect(res.body.data.lastTestSuccess).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain('xsmtpsib-secret-smtp-password');
  });

  it('blocks non-admin access to email settings', async () => {
    const auth = mockAuth(false);
    const res = await request(app)
      .get('/api/v1/admin/email-config')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf);
    expect(res.status).toBe(403);
  });

  it('verifies real SMTP connection via nodemailer on test email and records failures accurately', async () => {
    const auth = mockAuth(true);
    const savedConfig = {
      id: 'cfg-1',
      provider: 'GMAIL' as const,
      isEnabled: true,
      host: 'smtp.gmail.com',
      port: 587,
      username: 'academy@gmail.com',
      encryptedPassword: encryptSecret('gmail-app-password'),
      encryption: 'TLS' as const,
      fromName: 'LMS Academy',
      fromEmail: 'academy@gmail.com',
      replyToEmail: null,
      lastTestedAt: null,
      lastTestSuccess: null,
      lastTestError: null,
      updatedAt: new Date(),
    };

    vi.spyOn(emailRepository, 'findEmailConfig').mockResolvedValue(savedConfig);
    vi.spyOn(emailRepository, 'createEmailLog').mockResolvedValue({
      id: 'log-test-1',
      templateCode: 'smtp_test',
      toEmail: 'admin@example.com',
      subject: 'SMTP Test',
      status: 'QUEUED',
      attempts: 0,
      errorMessage: null,
      sentAt: null,
      createdAt: new Date(),
    });
    vi.spyOn(emailRepository, 'updateEmailLogStatus').mockImplementation(async (id, data) => ({
      id,
      templateCode: 'smtp_test',
      toEmail: 'admin@example.com',
      subject: 'SMTP Test',
      status: data.status,
      attempts: data.attempts ?? 1,
      errorMessage: data.errorMessage ?? null,
      sentAt: data.sentAt ?? null,
      createdAt: new Date(),
    }));
    vi.spyOn(emailRepository, 'updateEmailTestStatus').mockImplementation(async (_id, resData) => ({
      ...savedConfig,
      lastTestedAt: new Date(),
      lastTestSuccess: resData.success,
      lastTestError: resData.errorMessage,
    }));

    const verifyMock = vi.fn().mockRejectedValueOnce(new Error('535 Authentication failed'));
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: '<msg-1@gmail.com>' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      verify: verifyMock,
      sendMail: sendMailMock,
    } as never);

    // First attempt fails -> must mark lastTestSuccess: false and return 502
    const failRes = await request(app)
      .post('/api/v1/admin/email-config/test')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ toEmail: 'admin@example.com' });
    expect(failRes.status).toBe(502);
    expect(emailRepository.updateEmailTestStatus).toHaveBeenCalledWith('cfg-1', {
      success: false,
      errorMessage: '535 Authentication failed',
    });

    // Second attempt succeeds
    verifyMock.mockResolvedValueOnce(true);
    const passRes = await request(app)
      .post('/api/v1/admin/email-config/test')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ toEmail: 'admin@example.com', subject: 'Live Check' });

    expect(passRes.status).toBe(200);
    expect(passRes.body.data.config.lastTestSuccess).toBe(true);
    expect(passRes.body.data.log.status).toBe('SENT');
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'admin@example.com',
        subject: 'Live Check',
      }),
    );
  });

  it('escapes HTML placeholders safely when rendering email templates', () => {
    const renderedHtml = renderTemplateString(
      '<p>Hello {{student_name}}, order {{order_id}}</p>',
      { student_name: '<script>alert(1)</script>', order_id: 'ORD-100' },
      true,
    );
    expect(renderedHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(renderedHtml).toContain('ORD-100');

    const renderedText = renderTemplateString(
      'Hello {{student_name}}, reset: {{reset_link}}',
      { student_name: 'Asha', reset_link: 'https://lms.test/reset?t=1&u=2' },
      false,
    );
    expect(renderedText).toBe('Hello Asha, reset: https://lms.test/reset?t=1&u=2');
  });

  it('retries a failed email log cleanly using its EmailTemplate', async () => {
    const auth = mockAuth(true);
    vi.spyOn(emailRepository, 'findEmailLogById').mockResolvedValue({
      id: 'log-fail-1',
      templateCode: 'payment_success',
      toEmail: 'student@example.com',
      subject: 'Order Confirmed: ORD-99',
      status: 'FAILED',
      attempts: 1,
      errorMessage: 'Temporary socket timeout',
      sentAt: null,
      createdAt: new Date(),
    });
    vi.spyOn(emailRepository, 'findEmailConfig').mockResolvedValue({
      id: 'cfg-1',
      provider: 'SENDGRID',
      isEnabled: true,
      host: 'smtp.sendgrid.net',
      port: 587,
      username: 'apikey',
      encryptedPassword: encryptSecret('sg-secret'),
      encryption: 'TLS',
      fromName: 'LMS',
      fromEmail: 'no-reply@lms.test',
      replyToEmail: null,
      lastTestedAt: new Date(),
      lastTestSuccess: true,
      lastTestError: null,
      updatedAt: new Date(),
    });
    vi.spyOn(emailDispatchService, 'getCachedPayload').mockReturnValue({
      variables: { student_name: 'Riya', order_id: 'ORD-99', amount: 'INR 999.00' },
    });
    vi.spyOn(emailRepository, 'findEmailTemplateByCode').mockResolvedValue({
      id: 'tpl-1',
      code: 'payment_success',
      name: 'Payment Success',
      subject: 'Confirmed {{order_id}}',
      htmlBody: '<p>Hi {{student_name}}, paid {{amount}}</p>',
      textBody: 'Hi {{student_name}}, paid {{amount}}',
      isActive: true,
      updatedAt: new Date(),
    });
    vi.spyOn(emailRepository, 'findUserByEmail').mockResolvedValue(null);

    const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'ok-1' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: sendMailMock,
    } as never);
    vi.spyOn(emailRepository, 'updateEmailLogStatus').mockImplementation(async (id, data) => ({
      id,
      templateCode: 'payment_success',
      toEmail: 'student@example.com',
      subject: 'Order Confirmed: ORD-99',
      status: data.status,
      attempts: data.attempts ?? 2,
      errorMessage: data.errorMessage ?? null,
      sentAt: data.sentAt ?? null,
      createdAt: new Date(),
    }));

    const retryRes = await request(app)
      .post('/api/v1/admin/email-logs/log-fail-1/retry')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf);

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.status).toBe('SENT');
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Confirmed ORD-99',
        html: '<p>Hi Riya, paid INR 999.00</p>',
      }),
    );
  });

  it('sends admin announcements and allows students to read & mark notifications', async () => {
    const adminAuth = mockAuth(true);
    vi.spyOn(emailRepository, 'findActiveStudentUserIds').mockResolvedValue(['stu-1', 'stu-2']);
    const bulkSpy = vi
      .spyOn(emailRepository, 'createNotificationsBulk')
      .mockResolvedValue({ count: 2 });

    const announceRes = await request(app)
      .post('/api/v1/admin/notifications')
      .set('Cookie', adminAuth.cookies)
      .set('x-csrf-token', adminAuth.csrf)
      .send({
        title: 'Sunday Live Mock Test',
        message: 'Physics Mock starts at 10 AM.',
        type: 'ANNOUNCEMENT',
        targetAudience: 'ALL_STUDENTS',
        linkUrl: '/student/exams',
      });

    expect(announceRes.status).toBe(201);
    expect(announceRes.body.data.recipientsCount).toBe(2);
    expect(bulkSpy).toHaveBeenCalledTimes(1);

    // Student lists and marks read
    const stuAuth = mockAuth(false, 'stu-1');
    vi.spyOn(emailRepository, 'listUserNotifications').mockResolvedValue({
      items: [
        {
          id: 'notif-1',
          userId: 'stu-1',
          title: 'Sunday Live Mock Test',
          message: 'Physics Mock starts at 10 AM.',
          type: 'ANNOUNCEMENT',
          linkUrl: '/student/exams',
          isRead: false,
          readAt: null,
          createdAt: new Date(),
        },
      ],
      total: 1,
      unreadCount: 1,
    });
    vi.spyOn(emailRepository, 'markNotificationRead').mockResolvedValue({
      id: 'notif-1',
      userId: 'stu-1',
      title: 'Sunday Live Mock Test',
      message: 'Physics Mock starts at 10 AM.',
      type: 'ANNOUNCEMENT',
      linkUrl: '/student/exams',
      isRead: true,
      readAt: new Date(),
      createdAt: new Date(),
    });

    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', stuAuth.cookies)
      .set('x-csrf-token', stuAuth.csrf);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.unreadCount).toBe(1);
    expect(listRes.body.data.items).toHaveLength(1);

    const readRes = await request(app)
      .patch('/api/v1/notifications/notif-1/read')
      .set('Cookie', stuAuth.cookies)
      .set('x-csrf-token', stuAuth.csrf);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isRead).toBe(true);
  });
});
