import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { examRepository, type AttemptWithContext } from '../src/repositories/exam.repository.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { evaluateQuestionAnswer, validateQuestionAnswerKey } from '../src/utils/examEvaluator.js';
import { signAccessToken } from '../src/utils/jwt.js';

function makeStudent(id = 'student-1'): UserWithAuthContext {
  return {
    id,
    fullName: 'Exam Student',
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
  const accessToken = signAccessToken(user.id, `sess-${userId}`);
  vi.spyOn(authRepository, 'findSessionById').mockResolvedValue({
    id: `sess-${userId}`,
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
    cookies: [`lms_access_token=${accessToken}`, 'lms_csrf_token=csrf-test-token'],
    csrf: 'csrf-test-token',
  };
}

function makeAttemptContext(overrides?: Partial<AttemptWithContext>): AttemptWithContext {
  return {
    id: 'att-1',
    testId: 'test-1',
    userId: 'student-1',
    attemptNumber: 1,
    status: 'IN_PROGRESS',
    startedAt: new Date(Date.now() - 60_000),
    serverDeadline: new Date(Date.now() + 1_800_000),
    submittedAt: null,
    questionOrder: [{ questionId: 'q1', optionKeys: ['A', 'B'] }, { questionId: 'q2' }],
    createdAt: new Date(),
    updatedAt: new Date(),
    answers: [],
    result: null,
    test: {
      id: 'test-1',
      testSeriesId: null,
      testSeries: null,
      title: 'Physics Mock 1',
      slug: 'physics-mock-1',
      testType: 'FULL_MOCK',
      instructions: 'Read carefully',
      totalQuestions: 2,
      durationMinutes: 30,
      maximumMarks: 8 as never,
      passingMarks: 4 as never,
      defaultPositiveMarks: 4 as never,
      defaultNegativeMarks: 1 as never,
      shuffleQuestions: false,
      shuffleOptions: false,
      questionsPerPage: 1,
      attemptLimit: 1,
      startsAt: null,
      endsAt: null,
      resultPublishAt: null,
      immediateResult: true,
      allowAnswerChange: true,
      allowMarkForReview: true,
      isFree: true,
      status: 'PUBLISHED',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      sections: [],
      testQuestions: [
        {
          id: 'tq-1',
          testId: 'test-1',
          sectionId: null,
          questionId: 'q1',
          marksOverride: 4 as never,
          negOverride: 1 as never,
          displayOrder: 0,
          section: null,
          question: {
            id: 'q1',
            subjectId: 'sub-1',
            topicId: 'top-1',
            questionType: 'SINGLE_MCQ',
            difficulty: 'MEDIUM',
            questionText: 'SI unit of force?',
            imageUrl: null,
            passageText: null,
            correctAnswer: { key: 'A' },
            explanation: 'Force is measured in Newtons.',
            marks: 4 as never,
            negativeMarks: 1 as never,
            language: 'English',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            subject: { id: 'sub-1', name: 'Physics' },
            topic: { id: 'top-1', name: 'Mechanics' },
            options: [
              {
                id: 'opt-1',
                questionId: 'q1',
                optionKey: 'A',
                optionText: 'Newton',
                imageUrl: null,
                isCorrect: true,
                displayOrder: 0,
              },
              {
                id: 'opt-2',
                questionId: 'q1',
                optionKey: 'B',
                optionText: 'Joule',
                imageUrl: null,
                isCorrect: false,
                displayOrder: 1,
              },
            ],
          },
        },
        {
          id: 'tq-2',
          testId: 'test-1',
          sectionId: null,
          questionId: 'q2',
          marksOverride: 4 as never,
          negOverride: 1 as never,
          displayOrder: 1,
          section: null,
          question: {
            id: 'q2',
            subjectId: 'sub-1',
            topicId: 'top-1',
            questionType: 'NUMERICAL',
            difficulty: 'EASY',
            questionText: 'Acceleration due to gravity (m/s^2)?',
            imageUrl: null,
            passageText: null,
            correctAnswer: { value: 9.8, tolerance: 0.1 },
            explanation: 'g ≈ 9.8 m/s^2',
            marks: 4 as never,
            negativeMarks: 1 as never,
            language: 'English',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            subject: { id: 'sub-1', name: 'Physics' },
            topic: { id: 'top-1', name: 'Mechanics' },
            options: [],
          },
        },
      ],
    },
    ...overrides,
  };
}

describe('Phase 5 Examination Engine & Evaluator', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({} as never);
    vi.spyOn(emailDispatchService, 'queueEmail').mockResolvedValue();
  });

  it('validates answer keys strictly and scores all question types with negative marking', () => {
    expect(() =>
      validateQuestionAnswerKey(
        'SINGLE_MCQ',
        [
          { optionKey: 'A', optionText: 'One' },
          { optionKey: 'B', optionText: 'Two' },
        ],
        { key: 'Z' },
      ),
    ).toThrow();

    expect(evaluateQuestionAnswer('SINGLE_MCQ', { key: 'A' }, { key: 'A' }, 4, 1)).toEqual({
      attempted: true,
      isCorrect: true,
      marksAwarded: 4,
    });
    expect(evaluateQuestionAnswer('SINGLE_MCQ', { key: 'A' }, { key: 'B' }, 4, 1)).toEqual({
      attempted: true,
      isCorrect: false,
      marksAwarded: -1,
    });
    expect(evaluateQuestionAnswer('SINGLE_MCQ', { key: 'A' }, null, 4, 1)).toEqual({
      attempted: false,
      isCorrect: null,
      marksAwarded: 0,
    });
    expect(
      evaluateQuestionAnswer('MULTI_MCQ', { keys: ['A', 'C'] }, { keys: ['C', 'A'] }, 4, 1).isCorrect,
    ).toBe(true);
    expect(
      evaluateQuestionAnswer('NUMERICAL', { value: 9.8, tolerance: 0.1 }, { value: 9.85 }, 4, 0)
        .isCorrect,
    ).toBe(true);
    expect(
      evaluateQuestionAnswer(
        'FILL_BLANK',
        { accepted: ['New Delhi'], caseSensitive: false },
        { text: 'new delhi' },
        2,
        0,
      ).isCorrect,
    ).toBe(true);
  });

  it('restores active attempt without leaking correct answers and blocks unauthorized students', async () => {
    const { cookies } = mockStudentAuth('student-1');
    const attempt = makeAttemptContext();

    vi.spyOn(examRepository, 'findTestForAttempt').mockResolvedValueOnce(attempt.test as never);
    vi.spyOn(examRepository, 'findAttemptsForUserAndTest').mockResolvedValueOnce([attempt]);
    vi.spyOn(examRepository, 'findAttemptById').mockResolvedValueOnce(attempt);

    const app = createApp();
    const res = await request(app)
      .post('/api/v1/student/tests/test-1/start')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', 'csrf-test-token');

    expect(res.status).toBe(201);
    expect(res.body.data.attemptId).toBe('att-1');
    expect(res.body.data.remainingSeconds).toBeGreaterThan(0);
    // Security check: no correctAnswer or isCorrect leaked
    const q1 = res.body.data.questions[0];
    expect(q1.correctAnswer).toBeUndefined();
    expect(q1.explanation).toBeUndefined();
    expect(q1.options[0].isCorrect).toBeUndefined();

    // Another student cannot read attempt
    const other = mockStudentAuth('student-2');
    vi.spyOn(examRepository, 'findAttemptById').mockResolvedValueOnce(attempt);
    const forbidden = await request(app)
      .get('/api/v1/student/exams/attempts/att-1')
      .set('Cookie', other.cookies);
    expect(forbidden.status).toBe(403);
  });

  it('auto-submits when server deadline has expired and prevents duplicate scoring on resubmit', async () => {
    const { cookies, csrf } = mockStudentAuth('student-1');
    const expiredAttempt = makeAttemptContext({
      serverDeadline: new Date(Date.now() - 5_000),
    });

    vi.spyOn(examRepository, 'findAttemptById').mockResolvedValueOnce(expiredAttempt);
    vi.spyOn(examRepository, 'findAttemptById').mockResolvedValueOnce(expiredAttempt);
    const finalizeSpy = vi
      .spyOn(examRepository, 'finalizeAttemptWithEvaluation')
      .mockResolvedValueOnce({} as never);

    const app = createApp();
    const lateSave = await request(app)
      .patch('/api/v1/student/exams/attempts/att-1/answer')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ questionId: 'q1', selectedAnswer: { key: 'A' } });

    expect(lateSave.status).toBe(409);
    expect(lateSave.body.code).toBe('ATTEMPT_AUTO_SUBMITTED');
    expect(finalizeSpy).toHaveBeenCalledTimes(1);

    // Resubmitting an already evaluated attempt is idempotent
    vi.spyOn(examRepository, 'findAttemptById').mockResolvedValueOnce(
      makeAttemptContext({ status: 'AUTO_SUBMITTED' }),
    );
    const resubmit = await request(app)
      .post('/api/v1/student/exams/attempts/att-1/submit')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({});
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.status).toBe('AUTO_SUBMITTED');
    expect(finalizeSpy).toHaveBeenCalledTimes(1);
  });

  it('hides results and explanations until resultPublishAt when immediateResult is false', async () => {
    const { cookies } = mockStudentAuth('student-1');
    const scheduledAttempt = makeAttemptContext({
      status: 'EVALUATED',
      submittedAt: new Date(),
      test: {
        ...makeAttemptContext().test,
        immediateResult: false,
        resultPublishAt: new Date(Date.now() + 86_400_000),
      },
    });

    vi.spyOn(examRepository, 'findAttemptById').mockResolvedValueOnce(scheduledAttempt);

    const app = createApp();
    const res = await request(app)
      .get('/api/v1/student/exams/attempts/att-1/result')
      .set('Cookie', cookies);

    expect(res.status).toBe(200);
    expect(res.body.data.resultPublished).toBe(false);
    expect(res.body.data.result).toBeNull();
    expect(res.body.data.questionReviews).toEqual([]);
  });
});
