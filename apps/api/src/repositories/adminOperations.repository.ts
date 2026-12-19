import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

export class AdminOperationsRepository {
  async getAnalyticsRawData(params: {
    startDate?: Date;
    endDate?: Date;
    instructorId?: string;
  }) {
    const dateRange =
      params.startDate || params.endDate
        ? {
            ...(params.startDate ? { gte: params.startDate } : {}),
            ...(params.endDate ? { lte: params.endDate } : {}),
          }
        : undefined;

    const courseWhere: Prisma.CourseWhereInput = {
      deletedAt: null,
      ...(params.instructorId ? { instructorId: params.instructorId } : {}),
    };
    const tsWhere: Prisma.TestSeriesWhereInput = {
      deletedAt: null,
      ...(params.instructorId ? { instructorId: params.instructorId } : {}),
    };

    const [
      allCourses,
      allTestSeries,
      allTimeRevenueAgg,
      paidOrders,
      refunds,
      studentRegistrations,
      activeStudents,
      courseEnrollmentsCount,
      testSeriesEnrollmentsCount,
      examAttempts,
      recentPayments,
    ] = await Promise.all([
      prisma.course.findMany({
        where: courseWhere,
        select: {
          id: true,
          title: true,
          pricingType: true,
          _count: { select: { enrollments: true } },
        },
      }),
      prisma.testSeries.findMany({
        where: tsWhere,
        select: {
          id: true,
          title: true,
          pricingType: true,
          _count: { select: { enrollments: true } },
        },
      }),
      prisma.order.aggregate({
        where: { status: 'PAID' },
        _sum: { totalAmount: true },
      }),
      prisma.order.findMany({
        where: {
          status: 'PAID',
          ...(dateRange ? { paidAt: dateRange } : {}),
        },
        include: { items: true },
        orderBy: { paidAt: 'desc' },
      }),
      prisma.refund.findMany({
        where: {
          status: { in: ['COMPLETED', 'PROCESSING'] },
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        include: {
          payment: {
            include: {
              order: {
                select: { orderNumber: true, items: { select: { productType: true, productId: true } } },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({
        where: {
          deletedAt: null,
          roles: { some: { role: { code: 'STUDENT' } } },
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
      }),
      prisma.user.count({
        where: {
          deletedAt: null,
          status: 'ACTIVE',
          roles: { some: { role: { code: 'STUDENT' } } },
        },
      }),
      prisma.courseEnrollment.count({
        where: {
          ...(params.instructorId ? { course: { instructorId: params.instructorId } } : {}),
          ...(dateRange ? { enrolledAt: dateRange } : {}),
        },
      }),
      prisma.testSeriesEnrollment.count({
        where: {
          ...(params.instructorId ? { testSeries: { instructorId: params.instructorId } } : {}),
          ...(dateRange ? { enrolledAt: dateRange } : {}),
        },
      }),
      prisma.testAttempt.findMany({
        where: {
          status: { in: ['EVALUATED', 'AUTO_SUBMITTED', 'SUBMITTED'] },
          ...(dateRange ? { submittedAt: dateRange } : {}),
          ...(params.instructorId
            ? { test: { testSeries: { instructorId: params.instructorId } } }
            : {}),
        },
        include: {
          test: { select: { id: true, title: true, maximumMarks: true } },
          result: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          order: {
            select: {
              orderNumber: true,
              items: { select: { productType: true, productId: true } },
            },
          },
        },
      }),
    ]);

    return {
      allCourses,
      allTestSeries,
      allTimeTotalRevenue: Number(allTimeRevenueAgg._sum.totalAmount ?? 0),
      paidOrders,
      refunds,
      studentRegistrations,
      activeStudents,
      totalEnrollments: courseEnrollmentsCount + testSeriesEnrollmentsCount,
      examAttempts,
      recentPayments,
    };
  }

  async listAuditLogs(params: {
    page: number;
    limit: number;
    search?: string;
    action?: string;
    entityType?: string;
    startDate?: Date;
    endDate?: Date;
  }) {
    const where: Prisma.AuditLogWhereInput = {
      ...(params.action ? { action: { contains: params.action } } : {}),
      ...(params.entityType ? { entityType: { contains: params.entityType } } : {}),
      ...(params.startDate || params.endDate
        ? {
            createdAt: {
              ...(params.startDate ? { gte: params.startDate } : {}),
              ...(params.endDate ? { lte: params.endDate } : {}),
            },
          }
        : {}),
      ...(params.search
        ? {
            OR: [
              { action: { contains: params.search } },
              { entityType: { contains: params.search } },
              { entityId: { contains: params.search } },
              { user: { fullName: { contains: params.search } } },
              { user: { email: { contains: params.search } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          user: { select: { fullName: true, email: true } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { items, total };
  }

  // Assignments Admin / Instructor
  async listAdminAssignments(params: { courseId?: string; instructorId?: string }) {
    return prisma.assignment.findMany({
      where: {
        ...(params.courseId ? { courseId: params.courseId } : {}),
        ...(params.instructorId ? { course: { instructorId: params.instructorId } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        course: { select: { id: true, title: true, instructorId: true } },
        submissions: { select: { id: true, gradedAt: true } },
      },
    });
  }

  async findCourseOwner(courseId: string) {
    return prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, title: true, instructorId: true },
    });
  }

  async findAssignmentById(id: string) {
    return prisma.assignment.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, title: true, instructorId: true } },
        submissions: { select: { id: true, gradedAt: true } },
      },
    });
  }

  async createAssignment(data: {
    courseId: string;
    lessonId: string | null;
    title: string;
    instructions: string;
    maxMarks: number;
    dueDate: Date | null;
  }) {
    return prisma.assignment.create({
      data: {
        courseId: data.courseId,
        lessonId: data.lessonId,
        title: data.title,
        instructions: data.instructions,
        maxMarks: new Prisma.Decimal(data.maxMarks.toFixed(2)),
        dueDate: data.dueDate,
      },
      include: {
        course: { select: { id: true, title: true, instructorId: true } },
        submissions: { select: { id: true, gradedAt: true } },
      },
    });
  }

  async updateAssignment(
    id: string,
    data: Partial<{
      title: string;
      instructions: string;
      maxMarks: number;
      dueDate: Date | null;
    }>,
  ) {
    return prisma.assignment.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.instructions !== undefined ? { instructions: data.instructions } : {}),
        ...(data.maxMarks !== undefined
          ? { maxMarks: new Prisma.Decimal(data.maxMarks.toFixed(2)) }
          : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
      },
      include: {
        course: { select: { id: true, title: true, instructorId: true } },
        submissions: { select: { id: true, gradedAt: true } },
      },
    });
  }

  async deleteAssignment(id: string) {
    return prisma.assignment.delete({ where: { id } });
  }

  async listAssignmentSubmissions(assignmentId: string) {
    return prisma.assignmentSubmission.findMany({
      where: { assignmentId },
      orderBy: { submittedAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  async findSubmissionById(submissionId: string) {
    return prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: {
            course: { select: { id: true, title: true, instructorId: true } },
          },
        },
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  async gradeSubmissionTransaction(params: {
    submissionId: string;
    userId: string;
    assignmentTitle: string;
    maxMarks: number;
    marksObtained: number;
    feedback: string | null;
  }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.assignmentSubmission.update({
        where: { id: params.submissionId },
        data: {
          marksObtained: new Prisma.Decimal(params.marksObtained.toFixed(2)),
          feedback: params.feedback,
          gradedAt: new Date(),
        },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
      });

      await tx.notification.create({
        data: {
          userId: params.userId,
          title: 'Assignment Graded',
          message: `Your submission for "${params.assignmentTitle}" was graded: ${params.marksObtained}/${params.maxMarks}.`,
          type: 'SUCCESS',
          linkUrl: '/student/assignments',
        },
      });

      return updated;
    });
  }

  // Certificates Admin
  async listCertificateTemplates() {
    return prisma.certificateTemplate.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { certificates: true } } },
    });
  }

  async findCertificateTemplateById(id: string) {
    return prisma.certificateTemplate.findUnique({
      where: { id },
      include: { _count: { select: { certificates: true } } },
    });
  }

  async createCertificateTemplate(data: {
    name: string;
    logoUrl: string | null;
    signatureUrl: string | null;
    backgroundUrl: string | null;
    layoutConfig: Prisma.InputJsonValue;
    validityDays: number | null;
    isDefault: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.certificateTemplate.updateMany({ data: { isDefault: false } });
      }
      return tx.certificateTemplate.create({
        data,
        include: { _count: { select: { certificates: true } } },
      });
    });
  }

  async updateCertificateTemplate(
    id: string,
    data: Partial<{
      name: string;
      logoUrl: string | null;
      signatureUrl: string | null;
      backgroundUrl: string | null;
      layoutConfig: Prisma.InputJsonValue;
      validityDays: number | null;
      isDefault: boolean;
    }>,
  ) {
    return prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.certificateTemplate.updateMany({
          where: { id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.certificateTemplate.update({
        where: { id },
        data,
        include: { _count: { select: { certificates: true } } },
      });
    });
  }

  async listAdminCertificates(params: { page: number; limit: number; search?: string }) {
    const where: Prisma.CertificateWhereInput = params.search
      ? {
          OR: [
            { certificateNumber: { contains: params.search } },
            { user: { fullName: { contains: params.search } } },
            { user: { email: { contains: params.search } } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.certificate.findMany({
        where,
        orderBy: { issuedAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          user: { select: { fullName: true, email: true } },
          template: { select: { name: true } },
          course: { select: { title: true } },
          testSeries: { select: { title: true } },
        },
      }),
      prisma.certificate.count({ where }),
    ]);

    return { items, total };
  }

  async findUserByIdForCertificate(userId: string) {
    return prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, fullName: true, email: true },
    });
  }

  async createCertificateAdmin(data: {
    certificateNumber: string;
    userId: string;
    templateId: string;
    courseId: string | null;
    testSeriesId: string | null;
    expiresAt: Date | null;
  }) {
    return prisma.certificate.create({
      data,
      include: {
        user: { select: { fullName: true, email: true } },
        template: { select: { name: true } },
        course: { select: { title: true } },
        testSeries: { select: { title: true } },
      },
    });
  }

  async deleteCertificate(id: string) {
    return prisma.certificate.delete({ where: { id } });
  }
}

export const adminOperationsRepository = new AdminOperationsRepository();
