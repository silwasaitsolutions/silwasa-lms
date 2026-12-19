import { Prisma } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { studentPortalRepository } from '../src/repositories/studentPortal.repository.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { signAccessToken } from '../src/utils/jwt.js';

function makeStudent(id = 'student-1'): UserWithAuthContext {
  return {
    id,
    fullName: 'Aarav Sharma',
    email: `${id}@example.com`,
    phone: '9876543210',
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
        roleId: 'role-stu',
        createdAt: new Date(),
        role: {
          id: 'role-stu',
          code: ROLE_CODES.STUDENT,
          name: 'Student',
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: [],
        },
      },
    ],
  };
}

function mockStudentAuth(userId = 'student-1') {
  const user = makeStudent(userId);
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

describe('Phase 8: Student Dashboard Overview, Profile, Assignments & Certificates', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({
      id: 'audit-1',
      userId: null,
      action: 'TEST',
      entityType: 'StudentPortal',
      entityId: null,
      ipAddress: null,
      userAgent: null,
      metadata: null,
      createdAt: new Date(),
    });
    vi.spyOn(emailDispatchService, 'queueEmail').mockResolvedValue();
  });

  it('computes overview KPIs, score trends, and upcoming exams cleanly', async () => {
    const auth = mockStudentAuth();
    vi.spyOn(studentPortalRepository, 'findOverviewData').mockResolvedValue({
      courseEnrollments: [
        {
          id: 'enr-1',
          userId: 'student-1',
          courseId: 'c1',
          orderId: null,
          status: 'ACTIVE',
          progressPercent: new Prisma.Decimal(100),
          enrolledAt: new Date(),
          expiresAt: null,
          completedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
          course: {
            id: 'c1',
            title: 'Physics Mechanics',
            slug: 'physics-mechanics',
            thumbnailUrl: null,
            modules: [{ lessons: [{ id: 'l1' }, { id: 'l2' }] }],
          },
          lessonProgress: [{ lessonId: 'l1' }, { lessonId: 'l2' }],
        },
        {
          id: 'enr-2',
          userId: 'student-1',
          courseId: 'c2',
          orderId: null,
          status: 'ACTIVE',
          progressPercent: new Prisma.Decimal(50),
          enrolledAt: new Date(),
          expiresAt: null,
          completedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          course: {
            id: 'c2',
            title: 'Organic Chemistry',
            slug: 'organic-chemistry',
            thumbnailUrl: null,
            modules: [{ lessons: [{ id: 'l3' }, { id: 'l4' }] }],
          },
          lessonProgress: [{ lessonId: 'l3' }],
        },
      ],
      enrolledSeriesCount: 1,
      attempts: [
        {
          id: 'att-2',
          testId: 't1',
          userId: 'student-1',
          attemptNumber: 1,
          status: 'EVALUATED',
          startedAt: new Date(),
          serverDeadline: new Date(),
          submittedAt: new Date('2026-12-16T10:00:00Z'),
          questionOrder: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          test: {
            id: 't1',
            title: 'Mock 2',
            immediateResult: true,
            resultPublishAt: null,
          },
          result: {
            id: 'res-2',
            attemptId: 'att-2',
            totalQuestions: 10,
            correctCount: 9,
            incorrectCount: 1,
            unattemptedCount: 0,
            totalMarks: new Prisma.Decimal(100),
            marksObtained: new Prisma.Decimal(90),
            accuracyPercent: new Prisma.Decimal(90),
            percentageScore: new Prisma.Decimal(90),
            timeTakenSeconds: 400,
            rank: 1,
            isPassed: true,
            subjectBreakdown: null,
            topicBreakdown: null,
            publishedAt: new Date(),
          },
        },
        {
          id: 'att-1',
          testId: 't0',
          userId: 'student-1',
          attemptNumber: 1,
          status: 'EVALUATED',
          startedAt: new Date(),
          serverDeadline: new Date(),
          submittedAt: new Date('2026-12-15T10:00:00Z'),
          questionOrder: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          test: {
            id: 't0',
            title: 'Mock 1',
            immediateResult: true,
            resultPublishAt: null,
          },
          result: {
            id: 'res-1',
            attemptId: 'att-1',
            totalQuestions: 10,
            correctCount: 7,
            incorrectCount: 3,
            unattemptedCount: 0,
            totalMarks: new Prisma.Decimal(100),
            marksObtained: new Prisma.Decimal(70),
            accuracyPercent: new Prisma.Decimal(70),
            percentageScore: new Prisma.Decimal(70),
            timeTakenSeconds: 500,
            rank: 4,
            isPassed: true,
            subjectBreakdown: null,
            topicBreakdown: null,
            publishedAt: new Date(),
          },
        },
      ],
      candidateTests: [
        {
          id: 't-upcoming',
          testSeriesId: 'ts-1',
          title: 'Final Grand Mock',
          slug: 'final-grand-mock',
          testType: 'FULL_MOCK',
          instructions: null,
          totalQuestions: 50,
          durationMinutes: 60,
          maximumMarks: new Prisma.Decimal(200),
          passingMarks: new Prisma.Decimal(80),
          defaultPositiveMarks: new Prisma.Decimal(4),
          defaultNegativeMarks: new Prisma.Decimal(1),
          shuffleQuestions: false,
          shuffleOptions: false,
          questionsPerPage: 1,
          attemptLimit: 2,
          startsAt: null,
          endsAt: null,
          resultPublishAt: null,
          immediateResult: true,
          allowAnswerChange: true,
          allowMarkForReview: true,
          isFree: false,
          status: 'PUBLISHED',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          testSeries: { title: 'JEE Main 2026 Series' },
        },
      ],
      allUserAttempts: [{ testId: 't0' }, { testId: 't1' }],
      notifications: [],
      unreadNotificationCount: 0,
      certificatesCount: 1,
      ordersCount: 2,
    });

    const res = await request(app)
      .get('/api/v1/student/overview')
      .set('Cookie', auth.cookies);

    expect(res.status).toBe(200);
    expect(res.body.data.coursesSummary.totalEnrolled).toBe(2);
    expect(res.body.data.coursesSummary.completed).toBe(1);
    expect(res.body.data.coursesSummary.inProgress).toBe(1);
    expect(res.body.data.examsSummary.averageScorePercent).toBe(80);
    expect(res.body.data.examsSummary.bestScorePercent).toBe(90);
    expect(res.body.data.examsSummary.overallAccuracyPercent).toBe(80);
    expect(res.body.data.upcomingExams).toHaveLength(1);
    expect(res.body.data.certificatesCount).toBe(1);
  });

  it('updates student profile fields safely', async () => {
    const auth = mockStudentAuth();
    const updateSpy = vi
      .spyOn(studentPortalRepository, 'updateStudentProfile')
      .mockResolvedValue({
        id: 'student-1',
        fullName: 'Aarav Updated',
        email: 'student-1@example.com',
        phone: '9988776655',
        avatarUrl: null,
        emailVerifiedAt: new Date(),
        studentProfile: {
          id: 'sp-1',
          userId: 'student-1',
          classGrade: 'Class 12',
          academicSession: '2026-27',
          board: 'CBSE',
          schoolName: 'Delhi Public School',
          city: 'Delhi',
          state: 'Delhi',
          displayName: 'Aarav_Topper',
          termsAcceptedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

    const res = await request(app)
      .patch('/api/v1/student/profile')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        fullName: 'Aarav Updated',
        phone: '9988776655',
        classGrade: 'Class 12',
        displayName: 'Aarav_Topper',
      });

    expect(res.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(res.body.data.fullName).toBe('Aarav Updated');
  });

  it('enforces enrollment & ungraded checks before submitting assignments', async () => {
    const auth = mockStudentAuth();

    vi.spyOn(studentPortalRepository, 'findAssignmentAndEnrollment').mockResolvedValueOnce({
      assignment: {
        id: 'asg-1',
        courseId: 'c1',
        lessonId: null,
        title: 'Kinematics Problem Set',
        instructions: 'Solve Q1-Q5',
        maxMarks: new Prisma.Decimal(100),
        dueDate: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        course: { id: 'c1', title: 'Physics', slug: 'physics' },
      },
      enrollment: null,
      existingSubmission: null,
    });

    const unEnrolled = await request(app)
      .post('/api/v1/student/assignments/asg-1/submit')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({ submissionText: 'Attempt 1' });
    expect(unEnrolled.status).toBe(403);

    vi.spyOn(studentPortalRepository, 'findAssignmentAndEnrollment').mockResolvedValueOnce({
      assignment: {
        id: 'asg-1',
        courseId: 'c1',
        lessonId: null,
        title: 'Kinematics Problem Set',
        instructions: 'Solve Q1-Q5',
        maxMarks: new Prisma.Decimal(100),
        dueDate: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        course: { id: 'c1', title: 'Physics', slug: 'physics' },
      },
      enrollment: {
        id: 'enr-1',
        userId: 'student-1',
        courseId: 'c1',
        orderId: null,
        status: 'ACTIVE',
        progressPercent: new Prisma.Decimal(40),
        enrolledAt: new Date(),
        expiresAt: null,
        completedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      existingSubmission: null,
    });
    vi.spyOn(studentPortalRepository, 'upsertAssignmentSubmission').mockResolvedValue({
      id: 'sub-1',
      assignmentId: 'asg-1',
      userId: 'student-1',
      submissionText: 'Attached answers',
      attachmentUrl: 'https://example.com/solution.pdf',
      marksObtained: null,
      feedback: null,
      submittedAt: new Date(),
      gradedAt: null,
    });

    const okRes = await request(app)
      .post('/api/v1/student/assignments/asg-1/submit')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf)
      .send({
        submissionText: 'Attached answers',
        attachmentUrl: 'https://example.com/solution.pdf',
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.id).toBe('sub-1');
  });

  it('issues course certificates only on 100% completion and verifies publicly', async () => {
    const auth = mockStudentAuth();

    vi.spyOn(studentPortalRepository, 'findCourseForCertificate').mockResolvedValueOnce({
      enrollment: {
        id: 'enr-1',
        userId: 'student-1',
        courseId: 'c1',
        orderId: null,
        status: 'ACTIVE',
        progressPercent: new Prisma.Decimal(80),
        enrolledAt: new Date(),
        expiresAt: null,
        completedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        user: { id: 'student-1', fullName: 'Aarav', email: 'student-1@example.com' },
        course: {
          id: 'c1',
          title: 'Physics',
          slug: 'physics',
          certificateEnabled: true,
          certificateTemplateId: null,
        },
      },
      existingCertificate: null,
    });

    const incompleteRes = await request(app)
      .post('/api/v1/student/courses/c1/certificate')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf);
    expect(incompleteRes.status).toBe(400);
    expect(incompleteRes.body.code).toBe('COURSE_NOT_COMPLETED');

    // Completed course -> claim certificate
    vi.spyOn(studentPortalRepository, 'findCourseForCertificate').mockResolvedValueOnce({
      enrollment: {
        id: 'enr-1',
        userId: 'student-1',
        courseId: 'c1',
        orderId: null,
        status: 'ACTIVE',
        progressPercent: new Prisma.Decimal(100),
        enrolledAt: new Date(),
        expiresAt: null,
        completedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        user: { id: 'student-1', fullName: 'Aarav Sharma', email: 'student-1@example.com' },
        course: {
          id: 'c1',
          title: 'Physics Complete',
          slug: 'physics-complete',
          certificateEnabled: true,
          certificateTemplateId: 'tpl-1',
        },
      },
      existingCertificate: null,
    });
    vi.spyOn(studentPortalRepository, 'resolveOrCreateTemplate').mockResolvedValue({
      id: 'tpl-1',
      name: 'Standard Completion Certificate',
      logoUrl: null,
      signatureUrl: null,
      backgroundUrl: null,
      layoutConfig: {},
      validityDays: null,
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.spyOn(studentPortalRepository, 'createCertificate').mockResolvedValue({
      id: 'cert-1',
      certificateNumber: 'CERT-2026-AABBCCDD',
      userId: 'student-1',
      templateId: 'tpl-1',
      courseId: 'c1',
      testSeriesId: null,
      issuedAt: new Date(),
      expiresAt: null,
      metadata: null,
      user: { fullName: 'Aarav Sharma' },
      template: {
        id: 'tpl-1',
        name: 'Standard Completion Certificate',
        logoUrl: null,
        signatureUrl: null,
        backgroundUrl: null,
        layoutConfig: {},
        validityDays: null,
        isDefault: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      course: { title: 'Physics Complete' },
      testSeries: null,
    });
    vi.spyOn(studentPortalRepository, 'createNotification').mockResolvedValue({
      id: 'n-cert',
      userId: 'student-1',
      title: 'Certificate Issued!',
      message: 'Ready',
      type: 'SUCCESS',
      linkUrl: '/student/certificates',
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    });

    const claimRes = await request(app)
      .post('/api/v1/student/courses/c1/certificate')
      .set('Cookie', auth.cookies)
      .set('x-csrf-token', auth.csrf);

    expect(claimRes.status).toBe(201);
    expect(claimRes.body.data.certificateNumber).toBe('CERT-2026-AABBCCDD');

    // Public verification
    vi.spyOn(studentPortalRepository, 'findCertificateByNumber').mockResolvedValue({
      id: 'cert-1',
      certificateNumber: 'CERT-2026-AABBCCDD',
      userId: 'student-1',
      templateId: 'tpl-1',
      courseId: 'c1',
      testSeriesId: null,
      issuedAt: new Date(),
      expiresAt: null,
      metadata: null,
      user: { fullName: 'Aarav Sharma' },
      course: { title: 'Physics Complete' },
      testSeries: null,
    });

    const verifyRes = await request(app).get('/api/v1/public/certificates/verify/CERT-2026-AABBCCDD');
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.valid).toBe(true);
    expect(verifyRes.body.data.studentName).toBe('Aarav Sharma');
    expect(verifyRes.body.data.itemTitle).toBe('Physics Complete');
  });
});
