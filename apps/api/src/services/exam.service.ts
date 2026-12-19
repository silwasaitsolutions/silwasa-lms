import type {
  AuthUser,
  BreakdownEntry,
  ExamAttemptState,
  ExamQuestionForStudent,
  ExamResultDetail,
  LeaderboardEntry,
  StudentAttemptHistoryItem,
} from '@lms/shared';
import { Prisma } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { examRepository, type AttemptWithContext } from '../repositories/exam.repository.js';
import { evaluateQuestionAnswer } from '../utils/examEvaluator.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';
import { emailDispatchService } from './emailDispatch.service.js';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function isResultPublished(test: {
  immediateResult: boolean;
  resultPublishAt: Date | null;
}): boolean {
  if (test.immediateResult) return true;
  if (!test.resultPublishAt) return false;
  return test.resultPublishAt.getTime() <= Date.now();
}

function mapAttemptState(attempt: AttemptWithContext): ExamAttemptState {
  const sectionMap = new Map(attempt.test.sections.map((s) => [s.id, s.title]));
  const questionMap = new Map(attempt.test.testQuestions.map((tq) => [tq.questionId, tq]));

  const orderSpec: Array<{ questionId: string; optionKeys?: string[] }> = Array.isArray(
    attempt.questionOrder,
  )
    ? (attempt.questionOrder as Array<{ questionId: string; optionKeys?: string[] }>)
    : attempt.test.testQuestions.map((tq) => ({
        questionId: tq.questionId,
        optionKeys: tq.question.options.map((o) => o.optionKey),
      }));

  const questions: ExamQuestionForStudent[] = [];
  for (const spec of orderSpec) {
    const tq = questionMap.get(spec.questionId);
    if (!tq) continue;

    const optionByKey = new Map(tq.question.options.map((o) => [o.optionKey, o]));
    const orderedOptions = spec.optionKeys
      ? spec.optionKeys
          .map((k) => optionByKey.get(k))
          .filter((o): o is NonNullable<typeof o> => Boolean(o))
      : tq.question.options;

    questions.push({
      questionId: tq.questionId,
      sectionId: tq.sectionId,
      sectionTitle: tq.sectionId ? (sectionMap.get(tq.sectionId) ?? null) : null,
      questionType: tq.question.questionType,
      questionText: tq.question.questionText,
      imageUrl: tq.question.imageUrl,
      passageText: tq.question.passageText,
      marks:
        tq.marksOverride !== null
          ? Number(tq.marksOverride)
          : Number(tq.question.marks || attempt.test.defaultPositiveMarks),
      negativeMarks:
        tq.negOverride !== null
          ? Number(tq.negOverride)
          : Number(tq.question.negativeMarks || attempt.test.defaultNegativeMarks),
      // SECURITY: Never include option.isCorrect or question.correctAnswer in active attempt state
      options: orderedOptions.map((o) => ({
        optionKey: o.optionKey,
        optionText: o.optionText,
        imageUrl: o.imageUrl,
      })),
    });
  }

  const remainingSeconds = Math.max(
    0,
    Math.floor((attempt.serverDeadline.getTime() - Date.now()) / 1000),
  );

  return {
    attemptId: attempt.id,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    startedAt: attempt.startedAt.toISOString(),
    serverDeadline: attempt.serverDeadline.toISOString(),
    remainingSeconds,
    test: {
      id: attempt.test.id,
      title: attempt.test.title,
      slug: attempt.test.slug,
      durationMinutes: attempt.test.durationMinutes,
      maximumMarks: Number(attempt.test.maximumMarks),
      questionsPerPage: attempt.test.questionsPerPage,
      allowAnswerChange: attempt.test.allowAnswerChange,
      allowMarkForReview: attempt.test.allowMarkForReview,
      instructions: attempt.test.instructions,
    },
    questions,
    answers: attempt.answers.map((a) => ({
      questionId: a.questionId,
      selectedAnswer: a.selectedAnswer,
      isMarkedForReview: a.isMarkedForReview,
      timeSpentSeconds: a.timeSpentSeconds,
    })),
  };
}

export class ExamService {
  async startOrResumeAttempt(
    user: AuthUser,
    testId: string,
    meta: RequestMeta,
  ): Promise<ExamAttemptState> {
    const test = await examRepository.findTestForAttempt(testId);
    if (!test) {
      throw new AppError('Published test not found.', 404, 'TEST_NOT_FOUND');
    }

    const now = new Date();
    if (test.startsAt && test.startsAt > now) {
      throw new AppError('This examination has not started yet.', 403, 'TEST_NOT_STARTED');
    }
    if (test.endsAt && test.endsAt < now) {
      throw new AppError('This examination window has closed.', 403, 'TEST_WINDOW_CLOSED');
    }

    // Access check: test.isFree OR free testSeries OR active non-expired TestSeriesEnrollment
    if (!test.isFree) {
      if (!test.testSeries) {
        throw new AppError('You are not authorized to access this test.', 403, 'NOT_ENROLLED');
      }
      if (test.testSeries.pricingType !== 'FREE') {
        const enrollment = await examRepository.findTestSeriesEnrollment(
          user.id,
          test.testSeries.id,
        );
        if (!enrollment || enrollment.status !== 'ACTIVE') {
          throw new AppError(
            'Enroll in the test series to attempt this examination.',
            403,
            'NOT_ENROLLED',
          );
        }
        if (enrollment.expiresAt && enrollment.expiresAt <= now) {
          throw new AppError('Your test series enrollment has expired.', 403, 'ENROLLMENT_EXPIRED');
        }
      }
    }

    if (test.testQuestions.length === 0) {
      throw new AppError('This test has no questions assigned yet.', 400, 'TEST_HAS_NO_QUESTIONS');
    }

    const previousAttempts = await examRepository.findAttemptsForUserAndTest(user.id, testId);
    const activeAttempt = previousAttempts.find((a) => a.status === 'IN_PROGRESS');

    if (activeAttempt) {
      if (activeAttempt.serverDeadline <= now) {
        // Server deadline elapsed while student was offline; auto-submit before checking new attempt
        await this.submitAttempt(user, activeAttempt.id, true, meta);
      } else {
        const fullActive = await examRepository.findAttemptById(activeAttempt.id);
        if (fullActive) return mapAttemptState(fullActive);
      }
    }

    const completedCount = previousAttempts.filter((a) => a.status !== 'IN_PROGRESS').length;
    if (test.attemptLimit > 0 && completedCount >= test.attemptLimit) {
      throw new AppError(
        `Maximum attempt limit (${test.attemptLimit}) reached for this test.`,
        403,
        'ATTEMPT_LIMIT_REACHED',
      );
    }

    const orderedQuestions = test.shuffleQuestions
      ? shuffleArray(test.testQuestions)
      : test.testQuestions;

    const questionOrder = orderedQuestions.map((tq) => ({
      questionId: tq.questionId,
      optionKeys: test.shuffleOptions
        ? shuffleArray(tq.question.options.map((o) => o.optionKey))
        : tq.question.options.map((o) => o.optionKey),
    }));

    const serverDeadline = new Date(Date.now() + test.durationMinutes * 60 * 1000);
    const created = await examRepository.createAttempt({
      testId: test.id,
      userId: user.id,
      attemptNumber: previousAttempts.length + 1,
      serverDeadline,
      questionOrder: questionOrder as Prisma.InputJsonValue,
    });

    await auditService.log({
      userId: user.id,
      action: 'EXAM_ATTEMPT_STARTED',
      entityType: 'TestAttempt',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { testId: test.id, attemptNumber: created.attemptNumber },
    });

    return mapAttemptState(created);
  }

  async getAttemptState(user: AuthUser, attemptId: string, meta: RequestMeta): Promise<ExamAttemptState> {
    const attempt = await examRepository.findAttemptById(attemptId);
    if (!attempt) throw new AppError('Attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    if (attempt.userId !== user.id) {
      throw new AppError('Unauthorized access to examination attempt.', 403, 'FORBIDDEN');
    }

    if (attempt.status === 'IN_PROGRESS' && attempt.serverDeadline <= new Date()) {
      await this.submitAttempt(user, attemptId, true, meta);
      throw new AppError(
        'Examination time has expired and your attempt was automatically submitted.',
        409,
        'ATTEMPT_AUTO_SUBMITTED',
      );
    }

    if (attempt.status !== 'IN_PROGRESS') {
      throw new AppError(
        'This examination attempt has already been submitted.',
        409,
        'ATTEMPT_ALREADY_SUBMITTED',
      );
    }

    return mapAttemptState(attempt);
  }

  async saveAnswer(
    user: AuthUser,
    attemptId: string,
    input: {
      questionId: string;
      selectedAnswer?: unknown;
      isMarkedForReview?: boolean;
      timeSpentSeconds?: number;
    },
    meta: RequestMeta,
  ): Promise<{ saved: true; remainingSeconds: number }> {
    const attempt = await examRepository.findAttemptById(attemptId);
    if (!attempt) throw new AppError('Attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    if (attempt.userId !== user.id) {
      throw new AppError('Unauthorized access to examination attempt.', 403, 'FORBIDDEN');
    }

    if (attempt.status !== 'IN_PROGRESS') {
      throw new AppError('Cannot modify answers after submission.', 409, 'ATTEMPT_ALREADY_SUBMITTED');
    }

    const now = new Date();
    if (now > attempt.serverDeadline) {
      await this.submitAttempt(user, attemptId, true, meta);
      throw new AppError(
        'Time expired. Examination has been automatically submitted.',
        409,
        'ATTEMPT_AUTO_SUBMITTED',
      );
    }

    const belongsToTest = attempt.test.testQuestions.some(
      (tq) => tq.questionId === input.questionId,
    );
    if (!belongsToTest) {
      throw new AppError('Question does not belong to this examination.', 400, 'INVALID_QUESTION');
    }

    const hasSelectedAnswer = input.selectedAnswer !== undefined;
    if (hasSelectedAnswer && !attempt.test.allowAnswerChange) {
      const existingAnswer = await examRepository.findSavedAnswer(attemptId, input.questionId);
      if (existingAnswer && existingAnswer.selectedAnswer !== null) {
        throw new AppError(
          'Answer changing is disabled for this examination.',
          400,
          'ANSWER_CHANGE_FORBIDDEN',
        );
      }
    }

    const markReview = attempt.test.allowMarkForReview ? input.isMarkedForReview : false;

    await examRepository.upsertSavedAnswer({
      attemptId,
      questionId: input.questionId,
      hasSelectedAnswer,
      selectedAnswer:
        input.selectedAnswer === null
          ? (Prisma.JsonNull as unknown as Prisma.InputJsonValue)
          : (input.selectedAnswer as Prisma.InputJsonValue),
      isMarkedForReview: markReview,
      timeSpentSeconds: input.timeSpentSeconds,
    });

    return {
      saved: true,
      remainingSeconds: Math.max(
        0,
        Math.floor((attempt.serverDeadline.getTime() - Date.now()) / 1000),
      ),
    };
  }

  async submitAttempt(
    user: AuthUser,
    attemptId: string,
    autoSubmitFlag: boolean,
    meta: RequestMeta,
  ): Promise<{ attemptId: string; status: string; resultPublished: boolean }> {
    const attempt = await examRepository.findAttemptById(attemptId);
    if (!attempt) throw new AppError('Attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    if (attempt.userId !== user.id) {
      throw new AppError('Unauthorized access to examination attempt.', 403, 'FORBIDDEN');
    }

    // Idempotent return if already submitted/evaluated
    if (attempt.status !== 'IN_PROGRESS') {
      return {
        attemptId: attempt.id,
        status: attempt.status,
        resultPublished: isResultPublished(attempt.test),
      };
    }

    const now = new Date();
    const isExpired = now > attempt.serverDeadline;
    const finalStatus = autoSubmitFlag || isExpired ? 'AUTO_SUBMITTED' : 'EVALUATED';
    const effectiveSubmitTime = isExpired ? attempt.serverDeadline : now;
    const timeTakenSeconds = Math.max(
      1,
      Math.floor((effectiveSubmitTime.getTime() - attempt.startedAt.getTime()) / 1000),
    );

    const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let totalMarks = 0;
    let marksObtained = 0;

    const subjectAcc = new Map<string, BreakdownEntry>();
    const topicAcc = new Map<string, BreakdownEntry>();
    const answerEvaluations: Array<{
      questionId: string;
      isCorrect: boolean | null;
      marksAwarded: number;
    }> = [];

    for (const tq of attempt.test.testQuestions) {
      const q = tq.question;
      const posMarks =
        tq.marksOverride !== null
          ? Number(tq.marksOverride)
          : Number(q.marks || attempt.test.defaultPositiveMarks);
      const negMarks =
        tq.negOverride !== null
          ? Number(tq.negOverride)
          : Number(q.negativeMarks || attempt.test.defaultNegativeMarks);

      totalMarks += posMarks;
      const saved = answerMap.get(q.id);
      const evaluation = evaluateQuestionAnswer(
        q.questionType,
        q.correctAnswer,
        saved?.selectedAnswer ?? null,
        posMarks,
        negMarks,
      );

      answerEvaluations.push({
        questionId: q.id,
        isCorrect: evaluation.isCorrect,
        marksAwarded: evaluation.marksAwarded,
      });

      if (!evaluation.attempted) {
        unattemptedCount += 1;
      } else if (evaluation.isCorrect) {
        correctCount += 1;
      } else {
        incorrectCount += 1;
      }

      marksObtained += evaluation.marksAwarded;

      const subjId = q.subject?.id ?? 'general';
      const subjName = q.subject?.name ?? 'General';
      const sEntry = subjectAcc.get(subjId) ?? {
        id: subjId,
        name: subjName,
        totalQuestions: 0,
        correctCount: 0,
        incorrectCount: 0,
        unattemptedCount: 0,
        marksObtained: 0,
        totalMarks: 0,
        accuracyPercent: 0,
      };
      sEntry.totalQuestions += 1;
      sEntry.totalMarks += posMarks;
      sEntry.marksObtained += evaluation.marksAwarded;
      if (!evaluation.attempted) sEntry.unattemptedCount += 1;
      else if (evaluation.isCorrect) sEntry.correctCount += 1;
      else sEntry.incorrectCount += 1;
      subjectAcc.set(subjId, sEntry);

      if (q.topic) {
        const tEntry = topicAcc.get(q.topic.id) ?? {
          id: q.topic.id,
          name: q.topic.name,
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          unattemptedCount: 0,
          marksObtained: 0,
          totalMarks: 0,
          accuracyPercent: 0,
        };
        tEntry.totalQuestions += 1;
        tEntry.totalMarks += posMarks;
        tEntry.marksObtained += evaluation.marksAwarded;
        if (!evaluation.attempted) tEntry.unattemptedCount += 1;
        else if (evaluation.isCorrect) tEntry.correctCount += 1;
        else tEntry.incorrectCount += 1;
        topicAcc.set(q.topic.id, tEntry);
      }
    }

    const finalizeBreakdowns = (map: Map<string, BreakdownEntry>): BreakdownEntry[] =>
      Array.from(map.values()).map((b) => {
        const attempted = b.correctCount + b.incorrectCount;
        return {
          ...b,
          marksObtained: Number(b.marksObtained.toFixed(2)),
          totalMarks: Number(b.totalMarks.toFixed(2)),
          accuracyPercent: attempted > 0 ? Number(((b.correctCount / attempted) * 100).toFixed(2)) : 0,
        };
      });

    const attemptedTotal = correctCount + incorrectCount;
    const accuracyPercent =
      attemptedTotal > 0 ? Number(((correctCount / attemptedTotal) * 100).toFixed(2)) : 0;
    const effectiveMaxMarks = Number(attempt.test.maximumMarks) || totalMarks;
    const percentageScore =
      effectiveMaxMarks > 0
        ? Number(((marksObtained / effectiveMaxMarks) * 100).toFixed(2))
        : 0;
    const isPassed = marksObtained >= Number(attempt.test.passingMarks);

    await examRepository.finalizeAttemptWithEvaluation({
      attemptId: attempt.id,
      testId: attempt.test.id,
      userId: user.id,
      testTitle: attempt.test.title,
      finalStatus,
      submittedAt: effectiveSubmitTime,
      answerEvaluations,
      resultData: {
        totalQuestions: attempt.test.testQuestions.length,
        correctCount,
        incorrectCount,
        unattemptedCount,
        totalMarks: Number(effectiveMaxMarks.toFixed(2)),
        marksObtained: Number(marksObtained.toFixed(2)),
        accuracyPercent,
        percentageScore,
        timeTakenSeconds,
        isPassed,
        subjectBreakdown: finalizeBreakdowns(subjectAcc) as unknown as Prisma.InputJsonValue,
        topicBreakdown: finalizeBreakdowns(topicAcc) as unknown as Prisma.InputJsonValue,
      },
    });

    await emailDispatchService.queueEmail({
      templateCode: 'exam_result',
      toEmail: user.email,
      subject: `Submission Confirmed: ${attempt.test.title}`,
      previewText: `Your examination attempt for ${attempt.test.title} was submitted.`,
      variables: {
        student_name: user.fullName,
        student_email: user.email,
        test_series_name: attempt.test.title,
      },
    });

    await auditService.log({
      userId: user.id,
      action: 'EXAM_ATTEMPT_SUBMITTED',
      entityType: 'TestAttempt',
      entityId: attempt.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { finalStatus, marksObtained },
    });

    return {
      attemptId: attempt.id,
      status: finalStatus,
      resultPublished: isResultPublished(attempt.test),
    };
  }

  async getAttemptResult(user: AuthUser, attemptId: string): Promise<ExamResultDetail> {
    const attempt = await examRepository.findAttemptById(attemptId);
    if (!attempt) throw new AppError('Attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    if (attempt.userId !== user.id) {
      throw new AppError('Unauthorized access to examination result.', 403, 'FORBIDDEN');
    }

    if (attempt.status === 'IN_PROGRESS') {
      throw new AppError('Submit your examination before viewing results.', 400, 'EXAM_IN_PROGRESS');
    }

    const published = isResultPublished(attempt.test);
    if (!published || !attempt.result) {
      return {
        attemptId: attempt.id,
        testId: attempt.test.id,
        testTitle: attempt.test.title,
        status: attempt.status,
        resultPublished: false,
        resultPublishAt: attempt.test.resultPublishAt
          ? attempt.test.resultPublishAt.toISOString()
          : null,
        submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
        result: null,
        questionReviews: [],
      };
    }

    const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

    return {
      attemptId: attempt.id,
      testId: attempt.test.id,
      testTitle: attempt.test.title,
      status: attempt.status,
      resultPublished: true,
      resultPublishAt: attempt.test.resultPublishAt
        ? attempt.test.resultPublishAt.toISOString()
        : null,
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      result: {
        totalQuestions: attempt.result.totalQuestions,
        correctCount: attempt.result.correctCount,
        incorrectCount: attempt.result.incorrectCount,
        unattemptedCount: attempt.result.unattemptedCount,
        totalMarks: Number(attempt.result.totalMarks),
        marksObtained: Number(attempt.result.marksObtained),
        accuracyPercent: Number(attempt.result.accuracyPercent),
        percentageScore: Number(attempt.result.percentageScore),
        timeTakenSeconds: attempt.result.timeTakenSeconds,
        rank: attempt.result.rank,
        isPassed: attempt.result.isPassed,
        subjectBreakdown: Array.isArray(attempt.result.subjectBreakdown)
          ? (attempt.result.subjectBreakdown as unknown as BreakdownEntry[])
          : [],
        topicBreakdown: Array.isArray(attempt.result.topicBreakdown)
          ? (attempt.result.topicBreakdown as unknown as BreakdownEntry[])
          : [],
      },
      questionReviews: attempt.test.testQuestions.map((tq) => {
        const q = tq.question;
        const saved = answerMap.get(q.id);
        return {
          questionId: q.id,
          questionType: q.questionType,
          questionText: q.questionText,
          passageText: q.passageText,
          options: q.options.map((o) => ({
            id: o.id,
            optionKey: o.optionKey,
            optionText: o.optionText,
            imageUrl: o.imageUrl,
            displayOrder: o.displayOrder,
            isCorrect: o.isCorrect,
          })),
          selectedAnswer: saved?.selectedAnswer ?? null,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          isCorrect: saved?.isCorrect ?? null,
          marksAwarded: saved?.marksAwarded !== null && saved?.marksAwarded !== undefined ? Number(saved.marksAwarded) : 0,
          timeSpentSeconds: saved?.timeSpentSeconds ?? 0,
        };
      }),
    };
  }

  async listStudentAttempts(userId: string): Promise<StudentAttemptHistoryItem[]> {
    const attempts = await examRepository.listStudentAttempts(userId);
    return attempts.map((a) => {
      const published = isResultPublished(a.test);
      return {
        attemptId: a.id,
        testId: a.test.id,
        testTitle: a.test.title,
        testSlug: a.test.slug,
        attemptNumber: a.attemptNumber,
        status: a.status,
        startedAt: a.startedAt.toISOString(),
        submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
        marksObtained: published && a.result ? Number(a.result.marksObtained) : null,
        totalMarks: published && a.result ? Number(a.result.totalMarks) : null,
        percentageScore: published && a.result ? Number(a.result.percentageScore) : null,
        accuracyPercent: published && a.result ? Number(a.result.accuracyPercent) : null,
        rank: published && a.result ? a.result.rank : null,
        isPassed: published && a.result ? a.result.isPassed : null,
      };
    });
  }

  async getLeaderboard(query: {
    testId?: string;
    period: 'all' | 'weekly' | 'monthly';
    limit: number;
  }): Promise<LeaderboardEntry[]> {
    let since: Date | undefined;
    if (query.period === 'weekly') {
      since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (query.period === 'monthly') {
      since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    const rows = await examRepository.queryLeaderboard({
      testId: query.testId,
      since,
      limit: query.limit,
    });

    return rows.map((row, idx) => {
      const rawName =
        row.attempt.user.studentProfile?.displayName ||
        row.attempt.user.fullName.split(' ')[0] ||
        'Student';
      return {
        rank: idx + 1,
        displayName: rawName,
        marksObtained: Number(row.marksObtained),
        totalMarks: Number(row.totalMarks),
        percentageScore: Number(row.percentageScore),
        accuracyPercent: Number(row.accuracyPercent),
        timeTakenSeconds: row.timeTakenSeconds,
        testTitle: row.attempt.test.title,
      };
    });
  }
}

export const examService = new ExamService();
