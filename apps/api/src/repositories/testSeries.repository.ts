import type { PricingType, Prisma, PublishStatus, TestType } from '@prisma/client';
import { prisma } from '../config/database.js';

const testSeriesListInclude = {
  category: { select: { id: true, name: true, slug: true } },
  subject: { select: { id: true, name: true, slug: true } },
  instructor: {
    select: {
      id: true,
      headline: true,
      user: { select: { fullName: true } },
    },
  },
  _count: { select: { enrollments: true, tests: true } },
} satisfies Prisma.TestSeriesInclude;

const testListInclude = {
  testSeries: { select: { id: true, title: true, instructorId: true } },
} satisfies Prisma.TestInclude;

const testDetailInclude = {
  ...testListInclude,
  sections: {
    orderBy: { displayOrder: 'asc' },
    include: { subject: { select: { id: true, name: true } } },
  },
  testQuestions: {
    orderBy: { displayOrder: 'asc' },
    include: {
      question: {
        include: {
          subject: { select: { id: true, name: true } },
          topic: { select: { id: true, name: true } },
          options: { orderBy: { displayOrder: 'asc' } },
          tags: { include: { tag: true } },
        },
      },
    },
  },
} satisfies Prisma.TestInclude;

export type TestSeriesListRecord = Prisma.TestSeriesGetPayload<{
  include: typeof testSeriesListInclude;
}>;
export type TestListRecord = Prisma.TestGetPayload<{ include: typeof testListInclude }>;
export type TestDetailRecord = Prisma.TestGetPayload<{ include: typeof testDetailInclude }>;

export class TestSeriesRepository {
  async listTestSeries(params: {
    page: number;
    limit: number;
    search?: string;
    status?: PublishStatus;
    categoryId?: string;
    categorySlug?: string;
    pricingType?: PricingType;
    instructorId?: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.TestSeriesWhereInput = {
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.instructorId ? { instructorId: params.instructorId } : {}),
      ...(params.categoryId
        ? { OR: [{ categoryId: params.categoryId }, { subcategoryId: params.categoryId }] }
        : {}),
      ...(params.categorySlug
        ? {
            OR: [
              { category: { slug: params.categorySlug } },
              { subcategory: { slug: params.categorySlug } },
            ],
          }
        : {}),
      ...(params.pricingType ? { pricingType: params.pricingType } : {}),
      ...(params.search
        ? {
            OR: [
              { title: { contains: params.search } },
              { examType: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.testSeries.findMany({
        where,
        include: testSeriesListInclude,
        orderBy: { updatedAt: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.testSeries.count({ where }),
    ]);

    return { items, total };
  }

  async findTestSeriesById(id: string) {
    return prisma.testSeries.findFirst({
      where: { id, deletedAt: null },
      include: {
        ...testSeriesListInclude,
        tests: {
          where: { deletedAt: null },
          include: testListInclude,
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async findPublishedTestSeriesBySlug(slug: string) {
    return prisma.testSeries.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: {
        ...testSeriesListInclude,
        tests: {
          where: { deletedAt: null, status: 'PUBLISHED' },
          include: testListInclude,
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async findTestSeriesBySlug(slug: string, excludeId?: string) {
    return prisma.testSeries.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
  }

  async createTestSeries(data: Prisma.TestSeriesUncheckedCreateInput) {
    return prisma.testSeries.create({
      data,
      include: {
        ...testSeriesListInclude,
        tests: { include: testListInclude },
      },
    });
  }

  async updateTestSeries(id: string, data: Prisma.TestSeriesUncheckedUpdateInput) {
    return prisma.testSeries.update({
      where: { id },
      data,
      include: {
        ...testSeriesListInclude,
        tests: { where: { deletedAt: null }, include: testListInclude },
      },
    });
  }

  async softDeleteTestSeries(id: string): Promise<void> {
    await prisma.testSeries.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
  }

  // Enrollments
  async findEnrollment(userId: string, testSeriesId: string) {
    return prisma.testSeriesEnrollment.findUnique({
      where: { userId_testSeriesId: { userId, testSeriesId } },
    });
  }

  async listStudentEnrollments(userId: string) {
    return prisma.testSeriesEnrollment.findMany({
      where: { userId },
      include: {
        testSeries: { include: testSeriesListInclude },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  }

  async upsertFreeEnrollment(input: {
    userId: string;
    testSeriesId: string;
    expiresAt: Date | null;
    title: string;
    slug: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const enrollment = await tx.testSeriesEnrollment.upsert({
        where: { userId_testSeriesId: { userId: input.userId, testSeriesId: input.testSeriesId } },
        update: { status: 'ACTIVE', expiresAt: input.expiresAt },
        create: {
          userId: input.userId,
          testSeriesId: input.testSeriesId,
          status: 'ACTIVE',
          expiresAt: input.expiresAt,
        },
      });

      await tx.notification.create({
        data: {
          userId: input.userId,
          title: 'Test Series Enrollment Confirmed',
          message: `You are now enrolled in ${input.title}.`,
          type: 'ENROLLMENT',
          linkUrl: `/test-series/${input.slug}`,
        },
      });

      return enrollment;
    });
  }

  // Tests
  async listTests(params: {
    page: number;
    limit: number;
    search?: string;
    testSeriesId?: string;
    status?: PublishStatus;
    testType?: TestType;
    isFree?: boolean;
    instructorId?: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.TestWhereInput = {
      deletedAt: null,
      ...(params.testSeriesId ? { testSeriesId: params.testSeriesId } : {}),
      ...(params.instructorId ? { testSeries: { instructorId: params.instructorId } } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.testType ? { testType: params.testType } : {}),
      ...(params.isFree !== undefined ? { isFree: params.isFree } : {}),
      ...(params.search ? { title: { contains: params.search } } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.test.findMany({
        where,
        include: testListInclude,
        orderBy: { updatedAt: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.test.count({ where }),
    ]);

    return { items, total };
  }

  async findTestById(id: string): Promise<TestDetailRecord | null> {
    return prisma.test.findFirst({
      where: { id, deletedAt: null },
      include: testDetailInclude,
    });
  }

  async findTestBySlug(slug: string, excludeId?: string) {
    return prisma.test.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
  }

  async createTest(data: Prisma.TestUncheckedCreateInput): Promise<TestDetailRecord> {
    return prisma.$transaction(async (tx) => {
      const created = await tx.test.create({
        data,
        include: testDetailInclude,
      });

      if (created.testSeriesId) {
        const count = await tx.test.count({
          where: { testSeriesId: created.testSeriesId, deletedAt: null },
        });
        await tx.testSeries.update({
          where: { id: created.testSeriesId },
          data: { totalTests: count },
        });
      }

      return created;
    });
  }

  async updateTest(
    id: string,
    data: Prisma.TestUncheckedUpdateInput,
  ): Promise<TestDetailRecord> {
    return prisma.test.update({
      where: { id },
      data,
      include: testDetailInclude,
    });
  }

  async softDeleteTest(id: string, testSeriesId: string | null): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.test.update({
        where: { id },
        data: { deletedAt: new Date(), status: 'ARCHIVED' },
      });
      if (testSeriesId) {
        const count = await tx.test.count({
          where: { testSeriesId, deletedAt: null },
        });
        await tx.testSeries.update({
          where: { id: testSeriesId },
          data: { totalTests: count },
        });
      }
    });
  }

  async createSection(data: {
    testId: string;
    subjectId: string | null;
    title: string;
    durationMinutes: number | null;
    maxMarks: number | null;
    displayOrder: number;
  }) {
    return prisma.testSection.create({
      data,
      include: { subject: { select: { id: true, name: true } } },
    });
  }

  async deleteSection(sectionId: string): Promise<void> {
    await prisma.testSection.delete({ where: { id: sectionId } });
  }

  async assignQuestionsToTest(
    testId: string,
    items: Array<{
      questionId: string;
      sectionId: string | null;
      marksOverride: number | null;
      negOverride: number | null;
    }>,
  ): Promise<TestDetailRecord> {
    return prisma.$transaction(async (tx) => {
      const existingCount = await tx.testQuestion.count({ where: { testId } });

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i]!;
        await tx.testQuestion.upsert({
          where: { testId_questionId: { testId, questionId: item.questionId } },
          update: {
            sectionId: item.sectionId,
            marksOverride: item.marksOverride,
            negOverride: item.negOverride,
          },
          create: {
            testId,
            questionId: item.questionId,
            sectionId: item.sectionId,
            marksOverride: item.marksOverride,
            negOverride: item.negOverride,
            displayOrder: existingCount + i,
          },
        });
      }

      const totalQuestions = await tx.testQuestion.count({ where: { testId } });
      return tx.test.update({
        where: { id: testId },
        data: { totalQuestions },
        include: testDetailInclude,
      });
    });
  }

  async removeQuestionFromTest(testId: string, questionId: string): Promise<TestDetailRecord> {
    return prisma.$transaction(async (tx) => {
      await tx.testQuestion.deleteMany({ where: { testId, questionId } });
      const totalQuestions = await tx.testQuestion.count({ where: { testId } });
      return tx.test.update({
        where: { id: testId },
        data: { totalQuestions },
        include: testDetailInclude,
      });
    });
  }
}

export const testSeriesRepository = new TestSeriesRepository();
