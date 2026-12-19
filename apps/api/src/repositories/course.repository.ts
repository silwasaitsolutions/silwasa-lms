import type {
  DifficultyLevel,
  EnrollmentStatus,
  PricingType,
  Prisma,
  PublishStatus,
} from '@prisma/client';
import { prisma } from '../config/database.js';

const courseListInclude = {
  category: { select: { id: true, name: true, slug: true } },
  subcategory: { select: { id: true, name: true, slug: true } },
  instructor: {
    select: {
      id: true,
      headline: true,
      user: { select: { fullName: true } },
    },
  },
  modules: {
    select: {
      id: true,
      _count: { select: { lessons: true } },
    },
  },
  _count: { select: { enrollments: true } },
} satisfies Prisma.CourseInclude;

const courseDetailInclude = {
  ...courseListInclude,
  modules: {
    orderBy: { displayOrder: 'asc' },
    include: {
      lessons: {
        orderBy: { displayOrder: 'asc' },
        include: {
          resources: {
            orderBy: { createdAt: 'asc' },
          },
        },
      },
    },
  },
} satisfies Prisma.CourseInclude;

export type CourseListRecord = Prisma.CourseGetPayload<{ include: typeof courseListInclude }>;
export type CourseDetailRecord = Prisma.CourseGetPayload<{ include: typeof courseDetailInclude }>;

export class CourseRepository {
  async listCourses(params: {
    page: number;
    limit: number;
    search?: string;
    status?: PublishStatus;
    categoryId?: string;
    categorySlug?: string;
    pricingType?: PricingType;
    difficulty?: DifficultyLevel;
    instructorId?: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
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
      ...(params.difficulty ? { difficulty: params.difficulty } : {}),
      ...(params.instructorId ? { instructorId: params.instructorId } : {}),
      ...(params.search
        ? {
            OR: [
              { title: { contains: params.search } },
              { slug: { contains: params.search } },
              { shortDescription: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.course.findMany({
        where,
        include: courseListInclude,
        orderBy: { updatedAt: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.course.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string): Promise<CourseDetailRecord | null> {
    return prisma.course.findFirst({
      where: { id, deletedAt: null },
      include: courseDetailInclude,
    });
  }

  async findPublishedBySlug(slug: string): Promise<CourseDetailRecord | null> {
    return prisma.course.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: courseDetailInclude,
    });
  }

  async findBySlug(slug: string, excludeId?: string) {
    return prisma.course.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
  }

  async createCourse(data: Prisma.CourseUncheckedCreateInput): Promise<CourseDetailRecord> {
    return prisma.course.create({
      data,
      include: courseDetailInclude,
    });
  }

  async updateCourse(
    id: string,
    data: Prisma.CourseUncheckedUpdateInput,
  ): Promise<CourseDetailRecord> {
    return prisma.course.update({
      where: { id },
      data,
      include: courseDetailInclude,
    });
  }

  async softDeleteCourse(id: string): Promise<void> {
    await prisma.course.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
  }

  // Modules
  async findModuleById(moduleId: string) {
    return prisma.courseModule.findUnique({
      where: { id: moduleId },
      include: { course: { select: { id: true, instructorId: true, deletedAt: true } } },
    });
  }

  async createModule(data: {
    courseId: string;
    title: string;
    description: string | null;
    displayOrder: number;
  }) {
    return prisma.courseModule.create({
      data,
      include: { lessons: { include: { resources: true } } },
    });
  }

  async updateModule(
    moduleId: string,
    data: { title?: string; description?: string | null; displayOrder?: number },
  ) {
    return prisma.courseModule.update({
      where: { id: moduleId },
      data,
      include: { lessons: { orderBy: { displayOrder: 'asc' }, include: { resources: true } } },
    });
  }

  async deleteModule(moduleId: string): Promise<void> {
    await prisma.courseModule.delete({ where: { id: moduleId } });
  }

  async reorderModules(courseId: string, orderedIds: string[]): Promise<void> {
    await prisma.$transaction(
      orderedIds.map((id, idx) =>
        prisma.courseModule.updateMany({
          where: { id, courseId },
          data: { displayOrder: idx },
        }),
      ),
    );
  }

  // Lessons & Resources
  async findLessonById(lessonId: string) {
    return prisma.courseLesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: { course: { select: { id: true, instructorId: true, deletedAt: true } } },
        },
        resources: true,
      },
    });
  }

  async createLesson(data: Prisma.CourseLessonUncheckedCreateInput) {
    return prisma.courseLesson.create({
      data,
      include: { resources: true },
    });
  }

  async updateLesson(lessonId: string, data: Prisma.CourseLessonUncheckedUpdateInput) {
    return prisma.courseLesson.update({
      where: { id: lessonId },
      data,
      include: { resources: true },
    });
  }

  async deleteLesson(lessonId: string): Promise<void> {
    await prisma.courseLesson.delete({ where: { id: lessonId } });
  }

  async reorderLessons(moduleId: string, orderedIds: string[]): Promise<void> {
    await prisma.$transaction(
      orderedIds.map((id, idx) =>
        prisma.courseLesson.updateMany({
          where: { id, moduleId },
          data: { displayOrder: idx },
        }),
      ),
    );
  }

  async createLessonResource(data: Prisma.LessonResourceUncheckedCreateInput) {
    return prisma.lessonResource.create({ data });
  }

  async findLessonResourceById(resourceId: string) {
    return prisma.lessonResource.findUnique({
      where: { id: resourceId },
      include: {
        lesson: {
          include: {
            module: {
              include: { course: { select: { id: true, instructorId: true } } },
            },
          },
        },
      },
    });
  }

  async deleteLessonResource(resourceId: string): Promise<void> {
    await prisma.lessonResource.delete({ where: { id: resourceId } });
  }

  // Enrollments & Progress
  async findEnrollment(userId: string, courseId: string) {
    return prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      include: {
        lessonProgress: true,
      },
    });
  }

  async listStudentEnrollments(userId: string) {
    return prisma.courseEnrollment.findMany({
      where: { userId },
      include: {
        course: { include: courseListInclude },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  }

  async upsertFreeEnrollment(input: {
    userId: string;
    courseId: string;
    expiresAt: Date | null;
    courseTitle: string;
    courseSlug: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const enrollment = await tx.courseEnrollment.upsert({
        where: {
          userId_courseId: { userId: input.userId, courseId: input.courseId },
        },
        update: {
          status: 'ACTIVE',
          expiresAt: input.expiresAt,
        },
        create: {
          userId: input.userId,
          courseId: input.courseId,
          status: 'ACTIVE',
          expiresAt: input.expiresAt,
        },
      });

      await tx.notification.create({
        data: {
          userId: input.userId,
          title: 'Course Enrollment Confirmed',
          message: `You are now enrolled in ${input.courseTitle}.`,
          type: 'ENROLLMENT',
          linkUrl: `/student/courses/${input.courseSlug}`,
        },
      });

      return enrollment;
    });
  }

  async updateEnrollmentStatus(id: string, status: EnrollmentStatus) {
    return prisma.courseEnrollment.update({
      where: { id },
      data: { status },
    });
  }

  async recordLessonProgressAndRecalculate(input: {
    enrollmentId: string;
    userId: string;
    courseId: string;
    lessonId: string;
    isCompleted: boolean;
    watchedSeconds?: number;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.lessonProgress.upsert({
        where: {
          enrollmentId_lessonId: {
            enrollmentId: input.enrollmentId,
            lessonId: input.lessonId,
          },
        },
        update: {
          isCompleted: input.isCompleted,
          completedAt: input.isCompleted ? new Date() : null,
          ...(input.watchedSeconds !== undefined
            ? { watchedSeconds: input.watchedSeconds }
            : {}),
        },
        create: {
          enrollmentId: input.enrollmentId,
          userId: input.userId,
          lessonId: input.lessonId,
          isCompleted: input.isCompleted,
          watchedSeconds: input.watchedSeconds ?? 0,
          completedAt: input.isCompleted ? new Date() : null,
        },
      });

      const totalLessons = await tx.courseLesson.count({
        where: { module: { courseId: input.courseId } },
      });

      const completedLessons = await tx.lessonProgress.count({
        where: {
          enrollmentId: input.enrollmentId,
          isCompleted: true,
        },
      });

      const progressPercent =
        totalLessons > 0 ? Math.min(100, Number(((completedLessons / totalLessons) * 100).toFixed(2))) : 0;

      const updatedEnrollment = await tx.courseEnrollment.update({
        where: { id: input.enrollmentId },
        data: {
          progressPercent,
          completedAt: progressPercent >= 100 ? new Date() : null,
        },
      });

      const allProgress = await tx.lessonProgress.findMany({
        where: { enrollmentId: input.enrollmentId, isCompleted: true },
        select: { lessonId: true },
      });

      return {
        progressPercent: Number(updatedEnrollment.progressPercent),
        completedAt: updatedEnrollment.completedAt
          ? updatedEnrollment.completedAt.toISOString()
          : null,
        completedLessonIds: allProgress.map((p) => p.lessonId),
      };
    });
  }
}

export const courseRepository = new CourseRepository();
