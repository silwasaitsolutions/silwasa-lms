import {
  ROLE_CODES,
  type AuthUser,
  type CourseDetail,
  type CourseLessonSummary,
  type CourseListItem,
  type CourseModuleSummary,
  type LessonResourceSummary,
  type PaginationMeta,
  type StudentCourseEnrollmentSummary,
  type StudentCoursePlayerData,
} from '@lms/shared';
import type {
  DifficultyLevel,
  LessonType,
  PricingType,
  Prisma,
  PublishStatus,
  VideoProvider,
} from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { authRepository } from '../repositories/auth.repository.js';
import {
  courseRepository,
  type CourseDetailRecord,
  type CourseListRecord,
} from '../repositories/course.repository.js';
import { instructorRepository } from '../repositories/instructor.repository.js';
import { sanitizeCmsHtml } from '../utils/sanitize.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';
import { emailDispatchService } from './emailDispatch.service.js';

function asStringArray(value: Prisma.JsonValue | null): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

function asObjectArray<T extends Record<string, string>>(value: Prisma.JsonValue | null): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is T => typeof v === 'object' && v !== null && !Array.isArray(v),
  );
}

function mapCourseListItem(row: CourseListRecord | CourseDetailRecord): CourseListItem {
  const lessonCount = row.modules.reduce(
    (sum, m) => sum + ('lessons' in m ? m.lessons.length : m._count.lessons),
    0,
  );
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    shortDescription: row.shortDescription,
    thumbnailUrl: row.thumbnailUrl,
    featuredImageUrl: row.featuredImageUrl,
    language: row.language,
    difficulty: row.difficulty,
    durationText: row.durationText,
    pricingType: row.pricingType,
    regularPrice: Number(row.regularPrice),
    salePrice: row.salePrice !== null ? Number(row.salePrice) : null,
    discountPercentage: row.discountPercentage !== null ? Number(row.discountPercentage) : null,
    currency: row.currency,
    status: row.status,
    category: row.category,
    subcategory: row.subcategory,
    instructor: row.instructor
      ? {
          id: row.instructor.id,
          fullName: row.instructor.user.fullName,
          headline: row.instructor.headline,
        }
      : null,
    moduleCount: row.modules.length,
    lessonCount,
    enrollmentCount: row._count.enrollments,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapCourseDetail(
  row: CourseDetailRecord,
  visibility: 'admin' | 'public' | 'student',
): CourseDetail {
  const base = mapCourseListItem(row);
  const now = new Date();

  const modules: CourseModuleSummary[] = row.modules.map((mod) => ({
    id: mod.id,
    courseId: mod.courseId,
    title: mod.title,
    description: mod.description,
    displayOrder: mod.displayOrder,
    lessons: mod.lessons.map((lesson): CourseLessonSummary => {
      const isFutureScheduled =
        lesson.availableFrom !== null && lesson.availableFrom.getTime() > now.getTime();
      const canAccessContent =
        visibility === 'admin' ||
        (visibility === 'public' && lesson.isFreePreview && !isFutureScheduled) ||
        (visibility === 'student' && !isFutureScheduled);

      const resources: LessonResourceSummary[] = canAccessContent
        ? lesson.resources
            .filter((r) => visibility === 'admin' || (lesson.allowDownload && r.isDownloadable))
            .map((r) => ({
              id: r.id,
              lessonId: r.lessonId,
              title: r.title,
              fileUrl: r.fileUrl,
              mimeType: r.mimeType,
              fileSize: r.fileSize,
              isDownloadable: r.isDownloadable,
            }))
        : [];

      return {
        id: lesson.id,
        moduleId: lesson.moduleId,
        title: lesson.title,
        description: lesson.description,
        lessonType: lesson.lessonType,
        videoProvider: lesson.videoProvider,
        videoReference: canAccessContent ? lesson.videoReference : null,
        textContent: canAccessContent ? lesson.textContent : null,
        durationSeconds: lesson.durationSeconds,
        displayOrder: lesson.displayOrder,
        isFreePreview: lesson.isFreePreview,
        isMandatory: lesson.isMandatory,
        allowDownload: lesson.allowDownload,
        availableFrom: lesson.availableFrom ? lesson.availableFrom.toISOString() : null,
        resources,
      };
    }),
  }));

  return {
    ...base,
    fullDescription: row.fullDescription,
    previewVideoUrl: row.previewVideoUrl,
    classGrade: row.classGrade,
    academicSession: row.academicSession,
    validityDays: row.validityDays,
    taxPercentage: Number(row.taxPercentage),
    certificateEnabled: row.certificateEnabled,
    requirements: asStringArray(row.requirements),
    learningOutcomes: asStringArray(row.learningOutcomes),
    whatStudentsWillLearn: asStringArray(row.whatStudentsWillLearn),
    syllabus: asObjectArray<{ title: string; summary: string }>(row.syllabus),
    faqs: asObjectArray<{ question: string; answer: string }>(row.faqs),
    tags: asStringArray(row.tags),
    seoTitle: row.seoTitle,
    metaDescription: row.metaDescription,
    metaKeywords: row.metaKeywords,
    modules,
  };
}

export class CourseService {
  private isPrivilegedAdmin(user: AuthUser): boolean {
    return (
      user.roles.includes(ROLE_CODES.SUPER_ADMIN) || user.roles.includes(ROLE_CODES.ADMIN)
    );
  }

  private async resolveInstructorScope(user: AuthUser): Promise<string | undefined> {
    if (this.isPrivilegedAdmin(user)) return undefined;
    if (user.roles.includes(ROLE_CODES.INSTRUCTOR)) {
      const profile = await instructorRepository.findByUserId(user.id);
      if (!profile) {
        throw new AppError('Instructor profile not configured.', 403, 'FORBIDDEN');
      }
      return profile.id;
    }
    return undefined;
  }

  private async assertCourseAccess(user: AuthUser, courseInstructorId: string | null) {
    if (this.isPrivilegedAdmin(user)) return;
    if (user.roles.includes(ROLE_CODES.INSTRUCTOR)) {
      const profile = await instructorRepository.findByUserId(user.id);
      if (!profile || profile.id !== courseInstructorId) {
        throw new AppError('You can only manage your own assigned courses.', 403, 'FORBIDDEN');
      }
    }
  }

  async listAdminCourses(
    user: AuthUser,
    query: {
      page: number;
      limit: number;
      search?: string;
      status?: PublishStatus;
      categoryId?: string;
      pricingType?: PricingType;
      difficulty?: DifficultyLevel;
      sortOrder: 'asc' | 'desc';
    },
  ): Promise<{ courses: CourseListItem[]; meta: PaginationMeta }> {
    const scopedInstructorId = await this.resolveInstructorScope(user);
    const { items, total } = await courseRepository.listCourses({
      ...query,
      instructorId: scopedInstructorId,
    });
    return {
      courses: items.map(mapCourseListItem),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getAdminCourseById(user: AuthUser, id: string): Promise<CourseDetail> {
    const course = await courseRepository.findById(id);
    if (!course) throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    await this.assertCourseAccess(user, course.instructorId);
    return mapCourseDetail(course, 'admin');
  }

  async createCourse(
    user: AuthUser,
    input: {
      title: string;
      slug: string;
      shortDescription?: string | null;
      fullDescription?: string | null;
      featuredImageUrl?: string | null;
      thumbnailUrl?: string | null;
      previewVideoUrl?: string | null;
      instructorId?: string | null;
      categoryId?: string | null;
      subcategoryId?: string | null;
      classGrade?: string | null;
      academicSession?: string | null;
      language: string;
      difficulty: DifficultyLevel;
      durationText?: string | null;
      validityDays?: number | null;
      requirements: string[];
      learningOutcomes: string[];
      whatStudentsWillLearn: string[];
      syllabus: Array<{ title: string; summary: string }>;
      faqs: Array<{ question: string; answer: string }>;
      tags: string[];
      pricingType: PricingType;
      regularPrice: number;
      salePrice?: number | null;
      discountPercentage?: number | null;
      taxPercentage: number;
      currency: string;
      certificateEnabled: boolean;
      seoTitle?: string | null;
      metaDescription?: string | null;
      metaKeywords?: string | null;
      status: PublishStatus;
    },
    meta: RequestMeta,
  ): Promise<CourseDetail> {
    const slugConflict = await courseRepository.findBySlug(input.slug);
    if (slugConflict) {
      throw new AppError('A course with this slug already exists.', 409, 'SLUG_EXISTS');
    }

    const scopedInstructorId = await this.resolveInstructorScope(user);
    const resolvedInstructorId = scopedInstructorId ?? input.instructorId ?? null;

    const regularPrice = input.pricingType === 'FREE' ? 0 : input.regularPrice;
    const salePrice =
      input.pricingType === 'FREE' ? null : (input.salePrice ?? null);
    const computedDiscount =
      input.pricingType === 'PAID' &&
      salePrice !== null &&
      regularPrice > 0 &&
      input.discountPercentage === undefined
        ? Number((((regularPrice - salePrice) / regularPrice) * 100).toFixed(2))
        : (input.discountPercentage ?? null);

    const created = await courseRepository.createCourse({
      title: input.title,
      slug: input.slug,
      shortDescription: input.shortDescription ?? null,
      fullDescription: input.fullDescription ? sanitizeCmsHtml(input.fullDescription) : null,
      featuredImageUrl: input.featuredImageUrl ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      previewVideoUrl: input.previewVideoUrl ?? null,
      instructorId: resolvedInstructorId,
      categoryId: input.categoryId ?? null,
      subcategoryId: input.subcategoryId ?? null,
      classGrade: input.classGrade ?? null,
      academicSession: input.academicSession ?? null,
      language: input.language,
      difficulty: input.difficulty,
      durationText: input.durationText ?? null,
      validityDays: input.validityDays ?? null,
      requirements: input.requirements as Prisma.InputJsonValue,
      learningOutcomes: input.learningOutcomes as Prisma.InputJsonValue,
      whatStudentsWillLearn: input.whatStudentsWillLearn as Prisma.InputJsonValue,
      syllabus: input.syllabus as Prisma.InputJsonValue,
      faqs: input.faqs as Prisma.InputJsonValue,
      tags: input.tags as Prisma.InputJsonValue,
      pricingType: input.pricingType,
      regularPrice,
      salePrice,
      discountPercentage: computedDiscount,
      taxPercentage: input.taxPercentage,
      currency: input.currency,
      certificateEnabled: input.certificateEnabled,
      seoTitle: input.seoTitle ?? null,
      metaDescription: input.metaDescription ?? null,
      metaKeywords: input.metaKeywords ?? null,
      status: input.status,
      publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
    });

    await auditService.log({
      userId: user.id,
      action: 'COURSE_CREATED',
      entityType: 'Course',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { slug: created.slug, pricingType: created.pricingType },
    });

    return mapCourseDetail(created, 'admin');
  }

  async updateCourse(
    user: AuthUser,
    id: string,
    input: Record<string, unknown>,
    meta: RequestMeta,
  ): Promise<CourseDetail> {
    const existing = await courseRepository.findById(id);
    if (!existing) throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    await this.assertCourseAccess(user, existing.instructorId);

    if (typeof input.slug === 'string' && input.slug !== existing.slug) {
      const slugConflict = await courseRepository.findBySlug(input.slug, id);
      if (slugConflict) {
        throw new AppError('Another course already uses this slug.', 409, 'SLUG_EXISTS');
      }
    }

    const nextPricingType =
      (input.pricingType as PricingType | undefined) ?? existing.pricingType;
    const nextRegularPrice =
      nextPricingType === 'FREE'
        ? 0
        : typeof input.regularPrice === 'number'
          ? input.regularPrice
          : Number(existing.regularPrice);
    const nextSalePrice =
      nextPricingType === 'FREE'
        ? null
        : input.salePrice !== undefined
          ? (input.salePrice as number | null)
          : existing.salePrice !== null
            ? Number(existing.salePrice)
            : null;

    if (nextPricingType === 'PAID' && nextSalePrice !== null && nextSalePrice > nextRegularPrice) {
      throw new AppError('Sale price cannot exceed regular price.', 400, 'INVALID_PRICING');
    }

    const nextStatus = input.status as PublishStatus | undefined;

    const updated = await courseRepository.updateCourse(id, {
      ...(typeof input.title === 'string' ? { title: input.title } : {}),
      ...(typeof input.slug === 'string' ? { slug: input.slug } : {}),
      ...(input.shortDescription !== undefined
        ? { shortDescription: input.shortDescription as string | null }
        : {}),
      ...(input.fullDescription !== undefined
        ? {
            fullDescription:
              typeof input.fullDescription === 'string'
                ? sanitizeCmsHtml(input.fullDescription)
                : null,
          }
        : {}),
      ...(input.featuredImageUrl !== undefined
        ? { featuredImageUrl: input.featuredImageUrl as string | null }
        : {}),
      ...(input.thumbnailUrl !== undefined
        ? { thumbnailUrl: input.thumbnailUrl as string | null }
        : {}),
      ...(input.previewVideoUrl !== undefined
        ? { previewVideoUrl: input.previewVideoUrl as string | null }
        : {}),
      ...(input.instructorId !== undefined && this.isPrivilegedAdmin(user)
        ? { instructorId: input.instructorId as string | null }
        : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId as string | null } : {}),
      ...(input.subcategoryId !== undefined
        ? { subcategoryId: input.subcategoryId as string | null }
        : {}),
      ...(input.classGrade !== undefined ? { classGrade: input.classGrade as string | null } : {}),
      ...(input.academicSession !== undefined
        ? { academicSession: input.academicSession as string | null }
        : {}),
      ...(typeof input.language === 'string' ? { language: input.language } : {}),
      ...(input.difficulty !== undefined ? { difficulty: input.difficulty as DifficultyLevel } : {}),
      ...(input.durationText !== undefined
        ? { durationText: input.durationText as string | null }
        : {}),
      ...(input.validityDays !== undefined
        ? { validityDays: input.validityDays as number | null }
        : {}),
      ...(input.requirements !== undefined
        ? { requirements: input.requirements as Prisma.InputJsonValue }
        : {}),
      ...(input.learningOutcomes !== undefined
        ? { learningOutcomes: input.learningOutcomes as Prisma.InputJsonValue }
        : {}),
      ...(input.whatStudentsWillLearn !== undefined
        ? { whatStudentsWillLearn: input.whatStudentsWillLearn as Prisma.InputJsonValue }
        : {}),
      ...(input.syllabus !== undefined ? { syllabus: input.syllabus as Prisma.InputJsonValue } : {}),
      ...(input.faqs !== undefined ? { faqs: input.faqs as Prisma.InputJsonValue } : {}),
      ...(input.tags !== undefined ? { tags: input.tags as Prisma.InputJsonValue } : {}),
      pricingType: nextPricingType,
      regularPrice: nextRegularPrice,
      salePrice: nextSalePrice,
      ...(typeof input.taxPercentage === 'number' ? { taxPercentage: input.taxPercentage } : {}),
      ...(typeof input.currency === 'string' ? { currency: input.currency } : {}),
      ...(typeof input.certificateEnabled === 'boolean'
        ? { certificateEnabled: input.certificateEnabled }
        : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle as string | null } : {}),
      ...(input.metaDescription !== undefined
        ? { metaDescription: input.metaDescription as string | null }
        : {}),
      ...(input.metaKeywords !== undefined
        ? { metaKeywords: input.metaKeywords as string | null }
        : {}),
      ...(nextStatus !== undefined
        ? {
            status: nextStatus,
            ...(nextStatus === 'PUBLISHED' && !existing.publishedAt
              ? { publishedAt: new Date() }
              : {}),
          }
        : {}),
    });

    await auditService.log({
      userId: user.id,
      action: 'COURSE_UPDATED',
      entityType: 'Course',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapCourseDetail(updated, 'admin');
  }

  async deleteCourse(user: AuthUser, id: string, meta: RequestMeta): Promise<void> {
    const existing = await courseRepository.findById(id);
    if (!existing) throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    await this.assertCourseAccess(user, existing.instructorId);

    await courseRepository.softDeleteCourse(id);

    await auditService.log({
      userId: user.id,
      action: 'COURSE_DELETED',
      entityType: 'Course',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  // Curriculum: Modules
  async createModule(
    user: AuthUser,
    courseId: string,
    input: { title: string; description?: string | null; displayOrder?: number },
  ) {
    const course = await courseRepository.findById(courseId);
    if (!course) throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    await this.assertCourseAccess(user, course.instructorId);

    return courseRepository.createModule({
      courseId,
      title: input.title,
      description: input.description ?? null,
      displayOrder: input.displayOrder ?? course.modules.length,
    });
  }

  async updateModule(
    user: AuthUser,
    moduleId: string,
    input: { title?: string; description?: string | null; displayOrder?: number },
  ) {
    const mod = await courseRepository.findModuleById(moduleId);
    if (!mod || mod.course.deletedAt) {
      throw new AppError('Course module not found.', 404, 'MODULE_NOT_FOUND');
    }
    await this.assertCourseAccess(user, mod.course.instructorId);
    return courseRepository.updateModule(moduleId, input);
  }

  async deleteModule(user: AuthUser, moduleId: string) {
    const mod = await courseRepository.findModuleById(moduleId);
    if (!mod || mod.course.deletedAt) {
      throw new AppError('Course module not found.', 404, 'MODULE_NOT_FOUND');
    }
    await this.assertCourseAccess(user, mod.course.instructorId);
    await courseRepository.deleteModule(moduleId);
  }

  async reorderModules(user: AuthUser, courseId: string, orderedIds: string[]) {
    const course = await courseRepository.findById(courseId);
    if (!course) throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    await this.assertCourseAccess(user, course.instructorId);
    await courseRepository.reorderModules(courseId, orderedIds);
  }

  // Curriculum: Lessons & Resources
  async createLesson(
    user: AuthUser,
    moduleId: string,
    input: {
      title: string;
      description?: string | null;
      lessonType: LessonType;
      videoProvider?: VideoProvider | null;
      videoReference?: string | null;
      textContent?: string | null;
      durationSeconds?: number | null;
      displayOrder?: number;
      isFreePreview: boolean;
      isMandatory: boolean;
      allowDownload: boolean;
      availableFrom?: string | null;
    },
  ) {
    const mod = await courseRepository.findModuleById(moduleId);
    if (!mod || mod.course.deletedAt) {
      throw new AppError('Course module not found.', 404, 'MODULE_NOT_FOUND');
    }
    await this.assertCourseAccess(user, mod.course.instructorId);

    return courseRepository.createLesson({
      moduleId,
      title: input.title,
      description: input.description ?? null,
      lessonType: input.lessonType,
      videoProvider: input.videoProvider ?? null,
      videoReference: input.videoReference ?? null,
      textContent: input.textContent ? sanitizeCmsHtml(input.textContent) : null,
      durationSeconds: input.durationSeconds ?? null,
      displayOrder: input.displayOrder ?? 0,
      isFreePreview: input.isFreePreview,
      isMandatory: input.isMandatory,
      allowDownload: input.allowDownload,
      availableFrom: input.availableFrom ? new Date(input.availableFrom) : null,
    });
  }

  async updateLesson(
    user: AuthUser,
    lessonId: string,
    input: Partial<{
      title: string;
      description: string | null;
      lessonType: LessonType;
      videoProvider: VideoProvider | null;
      videoReference: string | null;
      textContent: string | null;
      durationSeconds: number | null;
      displayOrder: number;
      isFreePreview: boolean;
      isMandatory: boolean;
      allowDownload: boolean;
      availableFrom: string | null;
    }>,
  ) {
    const lesson = await courseRepository.findLessonById(lessonId);
    if (!lesson || lesson.module.course.deletedAt) {
      throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
    }
    await this.assertCourseAccess(user, lesson.module.course.instructorId);

    return courseRepository.updateLesson(lessonId, {
      title: input.title,
      description: input.description,
      lessonType: input.lessonType,
      videoProvider: input.videoProvider,
      videoReference: input.videoReference,
      textContent:
        input.textContent !== undefined
          ? input.textContent
            ? sanitizeCmsHtml(input.textContent)
            : null
          : undefined,
      durationSeconds: input.durationSeconds,
      displayOrder: input.displayOrder,
      isFreePreview: input.isFreePreview,
      isMandatory: input.isMandatory,
      allowDownload: input.allowDownload,
      availableFrom:
        input.availableFrom !== undefined
          ? input.availableFrom
            ? new Date(input.availableFrom)
            : null
          : undefined,
    });
  }

  async deleteLesson(user: AuthUser, lessonId: string) {
    const lesson = await courseRepository.findLessonById(lessonId);
    if (!lesson || lesson.module.course.deletedAt) {
      throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
    }
    await this.assertCourseAccess(user, lesson.module.course.instructorId);
    await courseRepository.deleteLesson(lessonId);
  }

  async reorderLessons(user: AuthUser, moduleId: string, orderedIds: string[]) {
    const mod = await courseRepository.findModuleById(moduleId);
    if (!mod || mod.course.deletedAt) {
      throw new AppError('Course module not found.', 404, 'MODULE_NOT_FOUND');
    }
    await this.assertCourseAccess(user, mod.course.instructorId);
    await courseRepository.reorderLessons(moduleId, orderedIds);
  }

  async addLessonResource(
    user: AuthUser,
    lessonId: string,
    input: {
      title: string;
      fileUrl: string;
      mimeType?: string | null;
      fileSize?: number | null;
      isDownloadable: boolean;
    },
  ) {
    const lesson = await courseRepository.findLessonById(lessonId);
    if (!lesson || lesson.module.course.deletedAt) {
      throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
    }
    await this.assertCourseAccess(user, lesson.module.course.instructorId);

    return courseRepository.createLessonResource({
      lessonId,
      title: input.title,
      fileUrl: input.fileUrl,
      mimeType: input.mimeType ?? null,
      fileSize: input.fileSize ?? null,
      isDownloadable: input.isDownloadable,
    });
  }

  async deleteLessonResource(user: AuthUser, resourceId: string) {
    const resource = await courseRepository.findLessonResourceById(resourceId);
    if (!resource) {
      throw new AppError('Lesson resource not found.', 404, 'RESOURCE_NOT_FOUND');
    }
    await this.assertCourseAccess(user, resource.lesson.module.course.instructorId);
    await courseRepository.deleteLessonResource(resourceId);
  }

  // Public Catalog
  async listPublicCourses(query: {
    page: number;
    limit: number;
    search?: string;
    categorySlug?: string;
    pricingType?: PricingType;
    difficulty?: DifficultyLevel;
    sortOrder: 'asc' | 'desc';
  }): Promise<{ courses: CourseListItem[]; meta: PaginationMeta }> {
    const { items, total } = await courseRepository.listCourses({
      ...query,
      status: 'PUBLISHED',
    });
    return {
      courses: items.map(mapCourseListItem),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getPublicCourseBySlug(slug: string): Promise<CourseDetail> {
    const course = await courseRepository.findPublishedBySlug(slug);
    if (!course) {
      throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    }
    return mapCourseDetail(course, 'public');
  }

  // Student Enrollments & Progress
  async enrollInFreeCourse(user: AuthUser, courseId: string, meta: RequestMeta) {
    const freeEnabled = await authRepository.getSettingValue('system.freeEnrollmentEnabled');
    if (freeEnabled === false) {
      throw new AppError(
        'Free course enrollment is currently disabled.',
        403,
        'FREE_ENROLLMENT_DISABLED',
      );
    }

    const course = await courseRepository.findById(courseId);
    if (!course || course.status !== 'PUBLISHED') {
      throw new AppError('Published course not found.', 404, 'COURSE_NOT_FOUND');
    }

    if (course.pricingType !== 'FREE') {
      throw new AppError(
        'This is a paid course. Complete checkout to enroll.',
        400,
        'PAID_COURSE_REQUIRES_PAYMENT',
      );
    }

    const existing = await courseRepository.findEnrollment(user.id, courseId);
    if (
      existing &&
      existing.status === 'ACTIVE' &&
      (!existing.expiresAt || existing.expiresAt > new Date())
    ) {
      return {
        enrollmentId: existing.id,
        status: existing.status,
        alreadyEnrolled: true,
      };
    }

    const expiresAt = course.validityDays
      ? new Date(Date.now() + course.validityDays * 24 * 60 * 60 * 1000)
      : null;

    const enrollment = await courseRepository.upsertFreeEnrollment({
      userId: user.id,
      courseId: course.id,
      expiresAt,
      courseTitle: course.title,
      courseSlug: course.slug,
    });

    await emailDispatchService.queueEmail({
      templateCode: 'course_enrollment',
      toEmail: user.email,
      subject: `Enrolled in ${course.title}`,
      previewText: `You are now enrolled in ${course.title}.`,
      variables: {
        student_name: user.fullName,
        student_email: user.email,
        course_name: course.title,
      },
    });

    await auditService.log({
      userId: user.id,
      action: 'COURSE_FREE_ENROLLED',
      entityType: 'CourseEnrollment',
      entityId: enrollment.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { courseId: course.id },
    });

    return {
      enrollmentId: enrollment.id,
      status: enrollment.status,
      alreadyEnrolled: false,
    };
  }

  async listStudentCourses(userId: string): Promise<StudentCourseEnrollmentSummary[]> {
    const enrollments = await courseRepository.listStudentEnrollments(userId);
    const now = new Date();
    const results: StudentCourseEnrollmentSummary[] = [];

    for (const enr of enrollments) {
      let status = enr.status;
      if (status === 'ACTIVE' && enr.expiresAt && enr.expiresAt <= now) {
        await courseRepository.updateEnrollmentStatus(enr.id, 'EXPIRED');
        status = 'EXPIRED';
      }

      results.push({
        enrollmentId: enr.id,
        status,
        progressPercent: Number(enr.progressPercent),
        enrolledAt: enr.enrolledAt.toISOString(),
        expiresAt: enr.expiresAt ? enr.expiresAt.toISOString() : null,
        completedAt: enr.completedAt ? enr.completedAt.toISOString() : null,
        course: mapCourseListItem(enr.course),
      });
    }

    return results;
  }

  async getStudentCoursePlayer(userId: string, slug: string): Promise<StudentCoursePlayerData> {
    const course = await courseRepository.findPublishedBySlug(slug);
    if (!course) {
      throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    }

    const enrollment = await courseRepository.findEnrollment(userId, course.id);
    if (!enrollment) {
      throw new AppError(
        'You must enroll in this course to access its lessons.',
        403,
        'NOT_ENROLLED',
      );
    }

    if (enrollment.status === 'ACTIVE' && enrollment.expiresAt && enrollment.expiresAt <= new Date()) {
      await courseRepository.updateEnrollmentStatus(enrollment.id, 'EXPIRED');
      throw new AppError('Your enrollment for this course has expired.', 403, 'ENROLLMENT_EXPIRED');
    }

    if (enrollment.status !== 'ACTIVE') {
      throw new AppError(
        `Course access is unavailable (status: ${enrollment.status}).`,
        403,
        'ENROLLMENT_INACTIVE',
      );
    }

    return {
      enrollment: {
        id: enrollment.id,
        status: enrollment.status,
        progressPercent: Number(enrollment.progressPercent),
        enrolledAt: enrollment.enrolledAt.toISOString(),
        expiresAt: enrollment.expiresAt ? enrollment.expiresAt.toISOString() : null,
        completedAt: enrollment.completedAt ? enrollment.completedAt.toISOString() : null,
      },
      course: mapCourseDetail(course, 'student'),
      completedLessonIds: enrollment.lessonProgress
        .filter((lp) => lp.isCompleted)
        .map((lp) => lp.lessonId),
    };
  }

  async updateStudentLessonProgress(
    userId: string,
    courseId: string,
    lessonId: string,
    input: { isCompleted: boolean; watchedSeconds?: number },
  ) {
    const enrollment = await courseRepository.findEnrollment(userId, courseId);
    if (!enrollment) {
      throw new AppError('Enrollment not found.', 403, 'NOT_ENROLLED');
    }

    if (enrollment.status === 'ACTIVE' && enrollment.expiresAt && enrollment.expiresAt <= new Date()) {
      await courseRepository.updateEnrollmentStatus(enrollment.id, 'EXPIRED');
      throw new AppError('Your enrollment has expired.', 403, 'ENROLLMENT_EXPIRED');
    }

    if (enrollment.status !== 'ACTIVE') {
      throw new AppError('Course enrollment is not active.', 403, 'ENROLLMENT_INACTIVE');
    }

    const lesson = await courseRepository.findLessonById(lessonId);
    if (!lesson || lesson.module.course.id !== courseId) {
      throw new AppError('Lesson does not belong to this course.', 404, 'LESSON_NOT_FOUND');
    }

    return courseRepository.recordLessonProgressAndRecalculate({
      enrollmentId: enrollment.id,
      userId,
      courseId,
      lessonId,
      isCompleted: input.isCompleted,
      watchedSeconds: input.watchedSeconds,
    });
  }
}

export const courseService = new CourseService();
