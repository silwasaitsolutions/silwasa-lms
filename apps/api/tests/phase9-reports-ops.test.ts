import { Prisma } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { adminOperationsRepository } from '../src/repositories/adminOperations.repository.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { instructorRepository } from '../src/repositories/instructor.repository.js';
import { studentPortalRepository } from '../src/repositories/studentPortal.repository.js';
import { testSeriesRepository } from '../src/repositories/testSeries.repository.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { signAccessToken } from '../src/utils/jwt.js';

function makeActor(
  roleCode: string,
  perms: string[],
  id = roleCode === ROLE_CODES.INSTRUCTOR ? 'inst-user-1' : 'admin-1',
): UserWithAuthContext {
  return {
    id,
    fullName: roleCode === ROLE_CODES.INSTRUCTOR ? 'Prof. Instructor' : 'Super Admin',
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
        roleId: `role-${roleCode}`,
        createdAt: new Date(),
        role: {
          id: `role-${roleCode}`,
          code: roleCode,
          name: roleCode,
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: perms.map((code, idx) => ({
            id: `rp-${idx}`,
            roleId: `role-${roleCode}`,
            permissionId: `perm-${idx}`,
            createdAt: new Date(),
            permission: {
              id: `perm-${idx}`,
              code,
              name: code,
              description: null,
              module: 'ops',
              createdAt: new Date(),
            },
          })),
        },
      },
    ],
  };
}

function mockActorAuth(roleCode: string, perms: string[], id?: string) {
  const user = makeActor(roleCode, perms, id);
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

describe('Phase 9: Reports, CSV/Excel/PDF Exports, Audit Logs, Assignments, Certificates & Instructor Scope', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({
      id: 'audit-1',
      userId: null,
      action: 'TEST',
      entityType: 'Report',
      entityId: null,
      ipAddress: null,
      userAgent: null,
      metadata: null,
      createdAt: new Date(),
    });
    vi.spyOn(emailDispatchService, 'queueEmail').mockResolvedValue();
  });

  it('builds analytics reports and exports valid CSV, XLSX, and PDF files', async () => {
    const auth = mockActorAuth(ROLE_CODES.SUPER_ADMIN, [PERMISSIONS.REPORTS_VIEW]);

    vi.spyOn(adminOperationsRepository, 'getAnalyticsRawData').mockResolvedValue({
      allCourses: [
        {
          id: 'c1',
          title: 'Calculus Mastery',
          pricingType: 'PAID',
          _count: { enrollments: 12 },
        },
      ],
      allTestSeries: [
        {
          id: 'ts1',
          title: 'JEE Mock Series',
          pricingType: 'PAID',
          _count: { enrollments: 8 },
        },
      ],
      allTimeTotalRevenue: 5000,
      paidOrders: [
        {
          id: 'ord-1',
          orderNumber: 'ORD-101',
          userId: 'stu-1',
          couponId: null,
          subtotalAmount: new Prisma.Decimal(1500),
          discountAmount: new Prisma.Decimal(0),
          taxAmount: new Prisma.Decimal(0),
          totalAmount: new Prisma.Decimal(1500),
          currency: 'INR',
          status: 'PAID',
          paidAt: new Date('2026-12-10T10:00:00Z'),
          createdAt: new Date('2026-12-10T09:55:00Z'),
          updatedAt: new Date('2026-12-10T10:00:00Z'),
          items: [
            {
              id: 'oi-1',
              orderId: 'ord-1',
              productType: 'COURSE',
              productId: 'c1',
              title: 'Calculus Mastery',
              unitPrice: new Prisma.Decimal(1500),
              taxAmount: new Prisma.Decimal(0),
              totalPrice: new Prisma.Decimal(1500),
            },
          ],
        },
      ],
      refunds: [],
      studentRegistrations: 25,
      activeStudents: 22,
      totalEnrollments: 20,
      examAttempts: [
        {
          id: 'att-1',
          testId: 't1',
          userId: 'stu-1',
          attemptNumber: 1,
          status: 'EVALUATED',
          startedAt: new Date(),
          serverDeadline: new Date(),
          submittedAt: new Date(),
          questionOrder: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          test: { id: 't1', title: 'Calculus Unit Test', maximumMarks: new Prisma.Decimal(100) },
          result: {
            id: 'r1',
            attemptId: 'att-1',
            totalQuestions: 10,
            correctCount: 8,
            incorrectCount: 2,
            unattemptedCount: 0,
            totalMarks: new Prisma.Decimal(100),
            marksObtained: new Prisma.Decimal(80),
            accuracyPercent: new Prisma.Decimal(80),
            percentageScore: new Prisma.Decimal(80),
            timeTakenSeconds: 300,
            rank: 1,
            isPassed: true,
            subjectBreakdown: [{ id: 'sub-1', name: 'Mathematics', accuracyPercent: 80 }],
            topicBreakdown: null,
            publishedAt: new Date(),
          },
        },
      ],
      recentPayments: [],
    });

    const reportRes = await request(app)
      .get('/api/v1/admin/reports?startDate=2026-12-01&endDate=2026-12-31')
      .set('Cookie', auth.cookies);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.summary.periodRevenue).toBe(1500);
    expect(reportRes.body.data.summary.passRatePercent).toBe(100);
    expect(reportRes.body.data.courseRevenue[0].revenue).toBe(1500);
    expect(reportRes.body.data.subjectPerformance[0].subjectName).toBe('Mathematics');

    const csvRes = await request(app)
      .get('/api/v1/admin/reports/export?type=courses&format=csv')
      .set('Cookie', auth.cookies);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Calculus Mastery,12,1500.00');

    const xlsxRes = await request(app)
      .get('/api/v1/admin/reports/export?type=revenue&format=xlsx')
      .set('Cookie', auth.cookies)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(xlsxRes.status).toBe(200);
    expect((xlsxRes.body as Buffer).subarray(0, 2).toString('utf8')).toBe('PK');

    const pdfRes = await request(app)
      .get('/api/v1/admin/reports/export?type=exams&format=pdf')
      .set('Cookie', auth.cookies)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect((pdfRes.body as Buffer).subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('enforces instructor isolation on Test Series, Assignments, and Reports', async () => {
    const instAuth = mockActorAuth(ROLE_CODES.INSTRUCTOR, [
      PERMISSIONS.COURSES_MANAGE,
      PERMISSIONS.TEST_SERIES_MANAGE,
      PERMISSIONS.REPORTS_VIEW,
    ]);

    vi.spyOn(instructorRepository, 'findByUserId').mockResolvedValue({
      id: 'inst-prof-1',
      userId: 'inst-user-1',
      headline: 'Physics Lead',
      bio: null,
      socialLinks: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      user: {
        id: 'inst-user-1',
        fullName: 'Prof. Instructor',
        email: 'inst-user-1@example.com',
        avatarUrl: null,
        deletedAt: null,
      },
      _count: { courses: 1, testSeries: 1 },
    });

    // Instructor trying to edit ANOTHER instructor's Test Series -> 403
    vi.spyOn(testSeriesRepository, 'findTestSeriesById').mockResolvedValue({
      id: 'ts-other',
      instructorId: 'inst-prof-OTHER',
    } as never);

    const tsDeny = await request(app)
      .patch('/api/v1/admin/test-series/ts-other')
      .set('Cookie', instAuth.cookies)
      .set('x-csrf-token', instAuth.csrf)
      .send({ title: 'Hijacked Title' });
    expect(tsDeny.status).toBe(403);

    // Instructor creating assignment for ANOTHER instructor's course -> 403
    vi.spyOn(adminOperationsRepository, 'findCourseOwner').mockResolvedValueOnce({
      id: 'c-other',
      title: 'Other Course',
      instructorId: 'inst-prof-OTHER',
    });
    const asgDeny = await request(app)
      .post('/api/v1/admin/assignments')
      .set('Cookie', instAuth.cookies)
      .set('x-csrf-token', instAuth.csrf)
      .send({
        courseId: 'c-other',
        title: 'HW 1',
        instructions: 'Solve',
        maxMarks: 100,
      });
    expect(asgDeny.status).toBe(403);

    // Instructor grading submission on their OWN course -> 200
    vi.spyOn(adminOperationsRepository, 'findSubmissionById').mockResolvedValue({
      id: 'sub-1',
      assignmentId: 'asg-1',
      userId: 'stu-1',
      submissionText: 'Done',
      attachmentUrl: null,
      marksObtained: null,
      feedback: null,
      submittedAt: new Date(),
      gradedAt: null,
      user: { id: 'stu-1', fullName: 'Student 1', email: 's1@example.com' },
      assignment: {
        id: 'asg-1',
        courseId: 'c-own',
        lessonId: null,
        title: 'Own Assignment',
        instructions: 'Solve',
        maxMarks: new Prisma.Decimal(100),
        dueDate: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        course: { id: 'c-own', title: 'Own Physics', instructorId: 'inst-prof-1' },
      },
    });
    vi.spyOn(adminOperationsRepository, 'gradeSubmissionTransaction').mockResolvedValue({
      id: 'sub-1',
      assignmentId: 'asg-1',
      userId: 'stu-1',
      submissionText: 'Done',
      attachmentUrl: null,
      marksObtained: new Prisma.Decimal(92),
      feedback: 'Excellent work',
      submittedAt: new Date(),
      gradedAt: new Date(),
      user: { id: 'stu-1', fullName: 'Student 1', email: 's1@example.com' },
    });

    const gradeOk = await request(app)
      .patch('/api/v1/admin/assignments/submissions/sub-1/grade')
      .set('Cookie', instAuth.cookies)
      .set('x-csrf-token', instAuth.csrf)
      .send({ marksObtained: 92, feedback: 'Excellent work' });
    expect(gradeOk.status).toBe(200);
    expect(gradeOk.body.data.marksObtained).toBe(92);
  });

  it('lists audit logs and manages certificate templates + manual issuance', async () => {
    const auth = mockActorAuth(ROLE_CODES.SUPER_ADMIN, [
      PERMISSIONS.AUDIT_LOGS_VIEW,
      PERMISSIONS.CERTIFICATES_MANAGE,
    ]);

    vi.spyOn(adminOperationsRepository, 'listAuditLogs').mockResolvedValue({
      items: [
        {
          id: 'al-1',
          userId: 'admin-1',
          action: 'COURSE_PUBLISHED',
          entityType: 'Course',
          entityId: 'c1',
          ipAddress: '127.0.0.1',
          userAgent: 'Vitest',
          metadata: { title: 'Course 1' },
          createdAt: new Date(),
          user: { fullName: 'Super Admin', email: 'admin-1@example.com' },
        },
      ],
      total: 1,
    });

    const logsRes = await request(app)
      .get('/api/v1/admin/audit-logs?action=COURSE_PUBLISHED')
      .set('Cookie', auth.cookies);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data[0].action).toBe('COURSE_PUBLISHED');

    vi.spyOn(adminOperationsRepository, 'createCertificateTemplate').mockResolvedValue({
      id: 'tpl-1',
      name: 'Gold Certificate',
      logoUrl: null,
      signatureUrl: null,
      backgroundUrl: null,
      layoutConfig: { titleText: 'Honor Certificate', subtitleText: 'Completed' },
      validityDays: 365,
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { certificates: 0 },
    });

    const tplRes = await request(app)
      .post('/api/v1/admin/certificates/templates')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ name: 'Gold Certificate', validityDays: 365, isDefault: true });
    expect(tplRes.status).toBe(201);
    expect(tplRes.body.data.isDefault).toBe(true);

    vi.spyOn(adminOperationsRepository, 'findUserByIdForCertificate').mockResolvedValue({
      id: 'stu-1',
      fullName: 'Rohan',
      email: 'rohan@example.com',
    });
    vi.spyOn(adminOperationsRepository, 'findCertificateTemplateById').mockResolvedValue({
      id: 'tpl-1',
      name: 'Gold Certificate',
      logoUrl: null,
      signatureUrl: null,
      backgroundUrl: null,
      layoutConfig: {},
      validityDays: 365,
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { certificates: 0 },
    });
    vi.spyOn(adminOperationsRepository, 'createCertificateAdmin').mockResolvedValue({
      id: 'cert-99',
      certificateNumber: 'CERT-2026-99887766',
      userId: 'stu-1',
      templateId: 'tpl-1',
      courseId: 'c1',
      testSeriesId: null,
      issuedAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
      metadata: null,
      user: { fullName: 'Rohan', email: 'rohan@example.com' },
      template: { name: 'Gold Certificate' },
      course: { title: 'Physics Complete' },
      testSeries: null,
    });
    vi.spyOn(studentPortalRepository, 'createNotification').mockResolvedValue({
      id: 'n1',
      userId: 'stu-1',
      title: 'Cert',
      message: 'Ok',
      type: 'SUCCESS',
      linkUrl: '/student/certificates',
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    });

    const issueRes = await request(app)
      .post('/api/v1/admin/certificates/issue')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ userId: 'stu-1', templateId: 'tpl-1', courseId: 'c1' });
    expect(issueRes.status).toBe(201);
    expect(issueRes.body.data.certificateNumber).toBe('CERT-2026-99887766');
  });
});
