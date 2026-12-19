import type { AttemptStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

const attemptInclude = {
  test: {
    include: {
      testSeries: true,
      sections: {
        orderBy: { displayOrder: 'asc' },
        include: { subject: { select: { id: true, name: true } } },
      },
      testQuestions: {
        orderBy: { displayOrder: 'asc' },
        include: {
          section: { select: { id: true, title: true } },
          question: {
            include: {
              subject: { select: { id: true, name: true } },
              topic: { select: { id: true, name: true } },
              options: { orderBy: { displayOrder: 'asc' } },
            },
          },
        },
      },
    },
  },
  answers: true,
  result: true,
} satisfies Prisma.TestAttemptInclude;

export type AttemptWithContext = Prisma.TestAttemptGetPayload<{
  include: typeof attemptInclude;
}>;

export class ExamRepository {
  async findTestForAttempt(testId: string) {
    return prisma.test.findFirst({
      where: { id: testId, status: 'PUBLISHED', deletedAt: null },
      include: {
        testSeries: true,
        testQuestions: {
          orderBy: { displayOrder: 'asc' },
          include: {
            question: {
              include: { options: { orderBy: { displayOrder: 'asc' } } },
            },
          },
        },
      },
    });
  }

  async findTestSeriesEnrollment(userId: string, testSeriesId: string) {
    return prisma.testSeriesEnrollment.findUnique({
      where: { userId_testSeriesId: { userId, testSeriesId } },
    });
  }

  async findAttemptsForUserAndTest(userId: string, testId: string) {
    return prisma.testAttempt.findMany({
      where: { userId, testId },
      orderBy: { attemptNumber: 'desc' },
    });
  }

  async findAttemptById(attemptId: string): Promise<AttemptWithContext | null> {
    return prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: attemptInclude,
    });
  }

  async createAttempt(input: {
    testId: string;
    userId: string;
    attemptNumber: number;
    serverDeadline: Date;
    questionOrder: Prisma.InputJsonValue;
  }) {
    return prisma.testAttempt.create({
      data: {
        testId: input.testId,
        userId: input.userId,
        attemptNumber: input.attemptNumber,
        status: 'IN_PROGRESS',
        serverDeadline: input.serverDeadline,
        questionOrder: input.questionOrder,
      },
      include: attemptInclude,
    });
  }

  async findSavedAnswer(attemptId: string, questionId: string) {
    return prisma.testAttemptAnswer.findUnique({
      where: { attemptId_questionId: { attemptId, questionId } },
    });
  }

  async upsertSavedAnswer(input: {
    attemptId: string;
    questionId: string;
    selectedAnswer?: Prisma.InputJsonValue;
    hasSelectedAnswer: boolean;
    isMarkedForReview?: boolean;
    timeSpentSeconds?: number;
  }) {
    return prisma.testAttemptAnswer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: input.attemptId,
          questionId: input.questionId,
        },
      },
      update: {
        ...(input.hasSelectedAnswer ? { selectedAnswer: input.selectedAnswer } : {}),
        ...(input.isMarkedForReview !== undefined
          ? { isMarkedForReview: input.isMarkedForReview }
          : {}),
        ...(input.timeSpentSeconds !== undefined
          ? { timeSpentSeconds: input.timeSpentSeconds }
          : {}),
      },
      create: {
        attemptId: input.attemptId,
        questionId: input.questionId,
        selectedAnswer: input.hasSelectedAnswer ? input.selectedAnswer : undefined,
        isMarkedForReview: input.isMarkedForReview ?? false,
        timeSpentSeconds: input.timeSpentSeconds ?? 0,
      },
    });
  }

  async finalizeAttemptWithEvaluation(input: {
    attemptId: string;
    testId: string;
    userId: string;
    testTitle: string;
    finalStatus: AttemptStatus;
    submittedAt: Date;
    answerEvaluations: Array<{
      questionId: string;
      isCorrect: boolean | null;
      marksAwarded: number;
    }>;
    resultData: {
      totalQuestions: number;
      correctCount: number;
      incorrectCount: number;
      unattemptedCount: number;
      totalMarks: number;
      marksObtained: number;
      accuracyPercent: number;
      percentageScore: number;
      timeTakenSeconds: number;
      isPassed: boolean;
      subjectBreakdown: Prisma.InputJsonValue;
      topicBreakdown: Prisma.InputJsonValue;
    };
  }) {
    return prisma.$transaction(async (tx) => {
      // Re-check inside transaction for idempotency against concurrent double-submit
      const current = await tx.testAttempt.findUniqueOrThrow({
        where: { id: input.attemptId },
        include: { result: true },
      });
      if (current.status !== 'IN_PROGRESS' && current.result) {
        return current.result;
      }

      for (const evalItem of input.answerEvaluations) {
        await tx.testAttemptAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: input.attemptId,
              questionId: evalItem.questionId,
            },
          },
          update: {
            isCorrect: evalItem.isCorrect,
            marksAwarded: evalItem.marksAwarded,
          },
          create: {
            attemptId: input.attemptId,
            questionId: evalItem.questionId,
            isCorrect: evalItem.isCorrect,
            marksAwarded: evalItem.marksAwarded,
          },
        });
      }

      await tx.testAttempt.update({
        where: { id: input.attemptId },
        data: {
          status: input.finalStatus,
          submittedAt: input.submittedAt,
        },
      });

      await tx.testResult.create({
        data: {
          attemptId: input.attemptId,
          ...input.resultData,
        },
      });

      // Recalculate ranks for all evaluated attempts on this test
      const allResults = await tx.testResult.findMany({
        where: { attempt: { testId: input.testId } },
        orderBy: [{ marksObtained: 'desc' }, { timeTakenSeconds: 'asc' }],
        select: { id: true },
      });

      for (let i = 0; i < allResults.length; i += 1) {
        await tx.testResult.update({
          where: { id: allResults[i]!.id },
          data: { rank: i + 1 },
        });
      }

      await tx.notification.create({
        data: {
          userId: input.userId,
          title: 'Examination Submitted',
          message: `Your attempt for ${input.testTitle} has been recorded.`,
          type: 'EXAM_RESULT',
          linkUrl: `/student/exams/results/${input.attemptId}`,
        },
      });

      return tx.testResult.findUniqueOrThrow({ where: { attemptId: input.attemptId } });
    });
  }

  async listStudentAttempts(userId: string) {
    return prisma.testAttempt.findMany({
      where: { userId },
      include: {
        test: { select: { id: true, title: true, slug: true, immediateResult: true, resultPublishAt: true } },
        result: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async queryLeaderboard(params: {
    testId?: string;
    since?: Date;
    limit: number;
  }) {
    return prisma.testResult.findMany({
      where: {
        ...(params.since ? { publishedAt: { gte: params.since } } : {}),
        attempt: {
          ...(params.testId ? { testId: params.testId } : {}),
          status: { in: ['SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED'] },
        },
      },
      include: {
        attempt: {
          include: {
            test: { select: { title: true } },
            user: {
              select: {
                fullName: true,
                studentProfile: { select: { displayName: true } },
              },
            },
          },
        },
      },
      orderBy: [{ marksObtained: 'desc' }, { timeTakenSeconds: 'asc' }],
      take: params.limit,
    });
  }
}

export const examRepository = new ExamRepository();
