import type {
  AuthUser,
  PaginationMeta,
  StudentTestSeriesEnrollmentSummary,
  TestDetail,
  TestListItem,
  TestSeriesDetail,
  TestSeriesListItem,
} from '@lms/shared';
import type { DifficultyLevel, PricingType, PublishStatus, TestType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import {
  testSeriesRepository,
  type TestDetailRecord,
  type TestListRecord,
  type TestSeriesListRecord,
} from '../repositories/testSeries.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';
import { mapQuestionSummary } from './question.service.js';
import {
  assertInstructorResourceAccess,
  resolveInstructorScope,
} from '../utils/instructorScope.js';

function mapTestListItem(t: TestListRecord): TestListItem {
  return {
    id: t.id,
    testSeriesId: t.testSeriesId,
    testSeriesTitle: t.testSeries?.title ?? null,
    title: t.title,
    slug: t.slug,
    testType: t.testType,
    totalQuestions: t.totalQuestions,
    durationMinutes: t.durationMinutes,
    maximumMarks: Number(t.maximumMarks),
    passingMarks: Number(t.passingMarks),
    defaultPositiveMarks: Number(t.defaultPositiveMarks),
    defaultNegativeMarks: Number(t.defaultNegativeMarks),
    attemptLimit: t.attemptLimit,
    isFree: t.isFree,
    status: t.status,
    startsAt: t.startsAt ? t.startsAt.toISOString() : null,
    endsAt: t.endsAt ? t.endsAt.toISOString() : null,
    immediateResult: t.immediateResult,
    resultPublishAt: t.resultPublishAt ? t.resultPublishAt.toISOString() : null,
    updatedAt: t.updatedAt.toISOString(),
  };
}

function mapTestDetail(t: TestDetailRecord): TestDetail {
  return {
    ...mapTestListItem(t),
    instructions: t.instructions,
    shuffleQuestions: t.shuffleQuestions,
    shuffleOptions: t.shuffleOptions,
    questionsPerPage: t.questionsPerPage,
    allowAnswerChange: t.allowAnswerChange,
    allowMarkForReview: t.allowMarkForReview,
    sections: t.sections.map((s) => ({
      id: s.id,
      testId: s.testId,
      subjectId: s.subjectId,
      subjectName: s.subject?.name ?? null,
      title: s.title,
      durationMinutes: s.durationMinutes,
      maxMarks: s.maxMarks !== null ? Number(s.maxMarks) : null,
      displayOrder: s.displayOrder,
    })),
    testQuestions: t.testQuestions.map((tq) => ({
      id: tq.id,
      testId: tq.testId,
      sectionId: tq.sectionId,
      questionId: tq.questionId,
      marksOverride: tq.marksOverride !== null ? Number(tq.marksOverride) : null,
      negOverride: tq.negOverride !== null ? Number(tq.negOverride) : null,
      displayOrder: tq.displayOrder,
      question: mapQuestionSummary(tq.question, true),
    })),
  };
}

function mapTestSeriesListItem(ts: TestSeriesListRecord): TestSeriesListItem {
  return {
    id: ts.id,
    title: ts.title,
    slug: ts.slug,
    description: ts.description,
    thumbnailUrl: ts.thumbnailUrl,
    classGrade: ts.classGrade,
    academicSession: ts.academicSession,
    examType: ts.examType,
    language: ts.language,
    difficulty: ts.difficulty,
    totalTests: ts._count.tests || ts.totalTests,
    validityDays: ts.validityDays,
    pricingType: ts.pricingType,
    regularPrice: Number(ts.regularPrice),
    salePrice: ts.salePrice !== null ? Number(ts.salePrice) : null,
    discountPercentage: ts.discountPercentage !== null ? Number(ts.discountPercentage) : null,
    currency: ts.currency,
    status: ts.status,
    category: ts.category,
    subject: ts.subject,
    instructor: ts.instructor
      ? {
          id: ts.instructor.id,
          fullName: ts.instructor.user.fullName,
          headline: ts.instructor.headline,
        }
      : null,
    enrollmentCount: ts._count.enrollments,
    updatedAt: ts.updatedAt.toISOString(),
  };
}

export class TestSeriesService {
  async listAdminTestSeries(
    query: {
      page: number;
      limit: number;
      search?: string;
      status?: PublishStatus;
      categoryId?: string;
      pricingType?: PricingType;
      sortOrder: 'asc' | 'desc';
    },
    actorUser?: AuthUser,
  ): Promise<{ testSeries: TestSeriesListItem[]; meta: PaginationMeta }> {
    const scopedInstructorId = actorUser ? await resolveInstructorScope(actorUser) : undefined;
    const { items, total } = await testSeriesRepository.listTestSeries({
      ...query,
      instructorId: scopedInstructorId,
    });
    return {
      testSeries: items.map(mapTestSeriesListItem),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getAdminTestSeriesById(id: string, actorUser?: AuthUser): Promise<TestSeriesDetail> {
    const ts = await testSeriesRepository.findTestSeriesById(id);
    if (!ts) throw new AppError('Test series not found.', 404, 'TEST_SERIES_NOT_FOUND');
    if (actorUser) {
      await assertInstructorResourceAccess(actorUser, ts.instructorId, 'test series');
    }
    return {
      ...mapTestSeriesListItem(ts),
      instructions: ts.instructions,
      certificateEnabled: ts.certificateEnabled,
      seoTitle: ts.seoTitle,
      metaDescription: ts.metaDescription,
      tests: ts.tests.map(mapTestListItem),
    };
  }

  async createTestSeries(
    actorUserId: string,
    input: {
      title: string;
      slug: string;
      description?: string | null;
      thumbnailUrl?: string | null;
      categoryId?: string | null;
      subcategoryId?: string | null;
      subjectId?: string | null;
      instructorId?: string | null;
      classGrade?: string | null;
      academicSession?: string | null;
      examType?: string | null;
      language: string;
      difficulty: DifficultyLevel;
      validityDays?: number | null;
      instructions?: string | null;
      pricingType: PricingType;
      regularPrice: number;
      salePrice?: number | null;
      discountPercentage?: number | null;
      currency: string;
      certificateEnabled: boolean;
      seoTitle?: string | null;
      metaDescription?: string | null;
      status: PublishStatus;
    },
    meta: RequestMeta,
    actorUser?: AuthUser,
  ): Promise<TestSeriesDetail> {
    const conflict = await testSeriesRepository.findTestSeriesBySlug(input.slug);
    if (conflict) throw new AppError('A test series with this slug already exists.', 409, 'SLUG_EXISTS');

    const scopedInstructorId = actorUser ? await resolveInstructorScope(actorUser) : undefined;
    const regularPrice = input.pricingType === 'FREE' ? 0 : input.regularPrice;
    const salePrice = input.pricingType === 'FREE' ? null : (input.salePrice ?? null);

    const created = await testSeriesRepository.createTestSeries({
      title: input.title,
      slug: input.slug,
      description: input.description ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      categoryId: input.categoryId ?? null,
      subcategoryId: input.subcategoryId ?? null,
      subjectId: input.subjectId ?? null,
      instructorId: scopedInstructorId ?? input.instructorId ?? null,
      classGrade: input.classGrade ?? null,
      academicSession: input.academicSession ?? null,
      examType: input.examType ?? null,
      language: input.language,
      difficulty: input.difficulty,
      validityDays: input.validityDays ?? null,
      instructions: input.instructions ?? null,
      pricingType: input.pricingType,
      regularPrice,
      salePrice,
      discountPercentage: input.discountPercentage ?? null,
      currency: input.currency,
      certificateEnabled: input.certificateEnabled,
      seoTitle: input.seoTitle ?? null,
      metaDescription: input.metaDescription ?? null,
      status: input.status,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'TEST_SERIES_CREATED',
      entityType: 'TestSeries',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ...mapTestSeriesListItem(created),
      instructions: created.instructions,
      certificateEnabled: created.certificateEnabled,
      seoTitle: created.seoTitle,
      metaDescription: created.metaDescription,
      tests: created.tests.map(mapTestListItem),
    };
  }

  async updateTestSeries(
    actorUserId: string,
    id: string,
    input: Record<string, unknown>,
    meta: RequestMeta,
    actorUser?: AuthUser,
  ): Promise<TestSeriesDetail> {
    const existing = await testSeriesRepository.findTestSeriesById(id);
    if (!existing) throw new AppError('Test series not found.', 404, 'TEST_SERIES_NOT_FOUND');
    if (actorUser) {
      await assertInstructorResourceAccess(actorUser, existing.instructorId, 'test series');
    }

    if (typeof input.slug === 'string' && input.slug !== existing.slug) {
      const conflict = await testSeriesRepository.findTestSeriesBySlug(input.slug, id);
      if (conflict) throw new AppError('Slug already in use.', 409, 'SLUG_EXISTS');
    }

    const updated = await testSeriesRepository.updateTestSeries(id, input);

    await auditService.log({
      userId: actorUserId,
      action: 'TEST_SERIES_UPDATED',
      entityType: 'TestSeries',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ...mapTestSeriesListItem(updated),
      instructions: updated.instructions,
      certificateEnabled: updated.certificateEnabled,
      seoTitle: updated.seoTitle,
      metaDescription: updated.metaDescription,
      tests: updated.tests.map(mapTestListItem),
    };
  }

  async deleteTestSeries(
    actorUserId: string,
    id: string,
    meta: RequestMeta,
    actorUser?: AuthUser,
  ): Promise<void> {
    const existing = await testSeriesRepository.findTestSeriesById(id);
    if (!existing) throw new AppError('Test series not found.', 404, 'TEST_SERIES_NOT_FOUND');
    if (actorUser) {
      await assertInstructorResourceAccess(actorUser, existing.instructorId, 'test series');
    }
    await testSeriesRepository.softDeleteTestSeries(id);
    await auditService.log({
      userId: actorUserId,
      action: 'TEST_SERIES_DELETED',
      entityType: 'TestSeries',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  // Public Catalog
  async listPublicTestSeries(query: {
    page: number;
    limit: number;
    search?: string;
    categorySlug?: string;
    pricingType?: PricingType;
    sortOrder: 'asc' | 'desc';
  }) {
    const { items, total } = await testSeriesRepository.listTestSeries({
      ...query,
      status: 'PUBLISHED',
    });
    return {
      testSeries: items.map(mapTestSeriesListItem),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getPublicTestSeriesBySlug(slug: string): Promise<TestSeriesDetail> {
    const ts = await testSeriesRepository.findPublishedTestSeriesBySlug(slug);
    if (!ts) throw new AppError('Test series not found.', 404, 'TEST_SERIES_NOT_FOUND');
    return {
      ...mapTestSeriesListItem(ts),
      instructions: ts.instructions,
      certificateEnabled: ts.certificateEnabled,
      seoTitle: ts.seoTitle,
      metaDescription: ts.metaDescription,
      tests: ts.tests.map(mapTestListItem),
    };
  }

  // Student Enrollments
  async enrollFreeTestSeries(userId: string, testSeriesId: string, meta: RequestMeta) {
    const ts = await testSeriesRepository.findTestSeriesById(testSeriesId);
    if (!ts || ts.status !== 'PUBLISHED') {
      throw new AppError('Published test series not found.', 404, 'TEST_SERIES_NOT_FOUND');
    }
    if (ts.pricingType !== 'FREE') {
      throw new AppError(
        'This is a paid test series. Complete checkout to enroll.',
        400,
        'PAID_SERIES_REQUIRES_PAYMENT',
      );
    }

    const expiresAt = ts.validityDays
      ? new Date(Date.now() + ts.validityDays * 24 * 60 * 60 * 1000)
      : null;
    const enrollment = await testSeriesRepository.upsertFreeEnrollment({
      userId,
      testSeriesId: ts.id,
      expiresAt,
      title: ts.title,
      slug: ts.slug,
    });

    await auditService.log({
      userId,
      action: 'TEST_SERIES_FREE_ENROLLED',
      entityType: 'TestSeriesEnrollment',
      entityId: enrollment.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { enrollmentId: enrollment.id, status: enrollment.status };
  }

  async listStudentTestSeries(userId: string): Promise<StudentTestSeriesEnrollmentSummary[]> {
    const rows = await testSeriesRepository.listStudentEnrollments(userId);
    return rows.map((r) => ({
      enrollmentId: r.id,
      status: r.status,
      enrolledAt: r.enrolledAt.toISOString(),
      expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
      testSeries: mapTestSeriesListItem(r.testSeries),
    }));
  }

  // Tests Management
  async listAdminTests(
    query: {
      page: number;
      limit: number;
      search?: string;
      testSeriesId?: string;
      status?: PublishStatus;
      testType?: TestType;
      isFree?: boolean;
      sortOrder: 'asc' | 'desc';
    },
    actorUser?: AuthUser,
  ) {
    const scopedInstructorId = actorUser ? await resolveInstructorScope(actorUser) : undefined;
    const { items, total } = await testSeriesRepository.listTests({
      ...query,
      instructorId: scopedInstructorId,
    });
    return {
      tests: items.map(mapTestListItem),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async listPublicPracticeTests(query: {
    page: number;
    limit: number;
    search?: string;
    testType?: TestType;
    sortOrder: 'asc' | 'desc';
  }) {
    const { items, total } = await testSeriesRepository.listTests({
      ...query,
      status: 'PUBLISHED',
      isFree: true,
    });
    return {
      tests: items.map(mapTestListItem),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getAdminTestById(id: string, actorUser?: AuthUser): Promise<TestDetail> {
    const t = await testSeriesRepository.findTestById(id);
    if (!t) throw new AppError('Test not found.', 404, 'TEST_NOT_FOUND');
    if (actorUser) {
      await assertInstructorResourceAccess(actorUser, t.testSeries?.instructorId, 'tests');
    }
    return mapTestDetail(t);
  }

  async createTest(
    actorUserId: string,
    input: {
      testSeriesId?: string | null;
      title: string;
      slug: string;
      testType: TestType;
      instructions?: string | null;
      durationMinutes: number;
      maximumMarks: number;
      passingMarks: number;
      defaultPositiveMarks: number;
      defaultNegativeMarks: number;
      shuffleQuestions: boolean;
      shuffleOptions: boolean;
      questionsPerPage: number;
      attemptLimit: number;
      startsAt?: string | null;
      endsAt?: string | null;
      resultPublishAt?: string | null;
      immediateResult: boolean;
      allowAnswerChange: boolean;
      allowMarkForReview: boolean;
      isFree: boolean;
      status: PublishStatus;
    },
    meta: RequestMeta,
  ): Promise<TestDetail> {
    const conflict = await testSeriesRepository.findTestBySlug(input.slug);
    if (conflict) throw new AppError('A test with this slug already exists.', 409, 'SLUG_EXISTS');

    const created = await testSeriesRepository.createTest({
      testSeriesId: input.testSeriesId ?? null,
      title: input.title,
      slug: input.slug,
      testType: input.testType,
      instructions: input.instructions ?? null,
      durationMinutes: input.durationMinutes,
      maximumMarks: input.maximumMarks,
      passingMarks: input.passingMarks,
      defaultPositiveMarks: input.defaultPositiveMarks,
      defaultNegativeMarks: input.defaultNegativeMarks,
      shuffleQuestions: input.shuffleQuestions,
      shuffleOptions: input.shuffleOptions,
      questionsPerPage: input.questionsPerPage,
      attemptLimit: input.attemptLimit,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      resultPublishAt: input.resultPublishAt ? new Date(input.resultPublishAt) : null,
      immediateResult: input.immediateResult,
      allowAnswerChange: input.allowAnswerChange,
      allowMarkForReview: input.allowMarkForReview,
      isFree: input.isFree,
      status: input.status,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'TEST_CREATED',
      entityType: 'Test',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapTestDetail(created);
  }

  async updateTest(
    actorUserId: string,
    id: string,
    input: Record<string, unknown>,
    meta: RequestMeta,
    actorUser?: AuthUser,
  ): Promise<TestDetail> {
    const existing = await testSeriesRepository.findTestById(id);
    if (!existing) throw new AppError('Test not found.', 404, 'TEST_NOT_FOUND');
    if (actorUser) {
      await assertInstructorResourceAccess(actorUser, existing.testSeries?.instructorId, 'tests');
    }

    if (typeof input.slug === 'string' && input.slug !== existing.slug) {
      const conflict = await testSeriesRepository.findTestBySlug(input.slug, id);
      if (conflict) throw new AppError('Slug already in use.', 409, 'SLUG_EXISTS');
    }

    const updated = await testSeriesRepository.updateTest(id, {
      ...input,
      ...(typeof input.startsAt === 'string' ? { startsAt: new Date(input.startsAt) } : {}),
      ...(typeof input.endsAt === 'string' ? { endsAt: new Date(input.endsAt) } : {}),
      ...(typeof input.resultPublishAt === 'string'
        ? { resultPublishAt: new Date(input.resultPublishAt) }
        : {}),
    });

    await auditService.log({
      userId: actorUserId,
      action: 'TEST_UPDATED',
      entityType: 'Test',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapTestDetail(updated);
  }

  async deleteTest(
    actorUserId: string,
    id: string,
    meta: RequestMeta,
    actorUser?: AuthUser,
  ): Promise<void> {
    const existing = await testSeriesRepository.findTestById(id);
    if (!existing) throw new AppError('Test not found.', 404, 'TEST_NOT_FOUND');
    if (actorUser) {
      await assertInstructorResourceAccess(actorUser, existing.testSeries?.instructorId, 'tests');
    }
    await testSeriesRepository.softDeleteTest(id, existing.testSeriesId);
    await auditService.log({
      userId: actorUserId,
      action: 'TEST_DELETED',
      entityType: 'Test',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async createTestSection(
    testId: string,
    input: {
      subjectId?: string | null;
      title: string;
      durationMinutes?: number | null;
      maxMarks?: number | null;
      displayOrder?: number;
    },
  ) {
    const test = await testSeriesRepository.findTestById(testId);
    if (!test) throw new AppError('Test not found.', 404, 'TEST_NOT_FOUND');

    return testSeriesRepository.createSection({
      testId,
      subjectId: input.subjectId ?? null,
      title: input.title,
      durationMinutes: input.durationMinutes ?? null,
      maxMarks: input.maxMarks ?? null,
      displayOrder: input.displayOrder ?? test.sections.length,
    });
  }

  async deleteTestSection(sectionId: string) {
    await testSeriesRepository.deleteSection(sectionId);
  }

  async assignQuestions(
    testId: string,
    items: Array<{
      questionId: string;
      sectionId?: string | null;
      marksOverride?: number | null;
      negOverride?: number | null;
    }>,
  ): Promise<TestDetail> {
    const test = await testSeriesRepository.findTestById(testId);
    if (!test) throw new AppError('Test not found.', 404, 'TEST_NOT_FOUND');

    const updated = await testSeriesRepository.assignQuestionsToTest(
      testId,
      items.map((item) => ({
        questionId: item.questionId,
        sectionId: item.sectionId ?? null,
        marksOverride: item.marksOverride ?? null,
        negOverride: item.negOverride ?? null,
      })),
    );
    return mapTestDetail(updated);
  }

  async removeQuestion(testId: string, questionId: string): Promise<TestDetail> {
    const updated = await testSeriesRepository.removeQuestionFromTest(testId, questionId);
    return mapTestDetail(updated);
  }
}

export const testSeriesService = new TestSeriesService();
