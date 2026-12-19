import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

export class StudentPortalRepository {
  async findOverviewData(userId: string) {
    const now = new Date();

    const [
      courseEnrollments,
      testSeriesEnrollments,
      attempts,
      notifications,
      unreadNotificationCount,
      certificatesCount,
      ordersCount,
    ] = await Promise.all([
      prisma.courseEnrollment.findMany({
        where: { userId, status: 'ACTIVE' },
        orderBy: { updatedAt: 'desc' },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              thumbnailUrl: true,
              modules: {
                select: {
                  lessons: { select: { id: true } },
                },
              },
            },
          },
          lessonProgress: {
            where: { isCompleted: true },
            select: { lessonId: true },
          },
        },
      }),
      prisma.testSeriesEnrollment.findMany({
        where: {
          userId,
          status: 'ACTIVE',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { testSeriesId: true },
      }),
      prisma.testAttempt.findMany({
        where: {
          userId,
          status: { in: ['EVALUATED', 'AUTO_SUBMITTED', 'SUBMITTED'] },
        },
        orderBy: { submittedAt: 'desc' },
        include: {
          result: true,
          test: {
            select: {
              id: true,
              title: true,
              immediateResult: true,
              resultPublishAt: true,
            },
          },
        },
      }),
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.certificate.count({ where: { userId } }),
      prisma.order.count({ where: { userId } }),
    ]);

    const enrolledSeriesIds = testSeriesEnrollments.map((ts) => ts.testSeriesId);

    const [candidateTests, allUserAttempts] = await Promise.all([
      prisma.test.findMany({
        where: {
          deletedAt: null,
          status: 'PUBLISHED',
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          AND: [
            {
              OR: [
                ...(enrolledSeriesIds.length > 0
                  ? [{ testSeriesId: { in: enrolledSeriesIds } }]
                  : []),
                { isFree: true },
              ],
            },
          ],
        },
        orderBy: [{ startsAt: 'asc' }, { createdAt: 'desc' }],
        take: 12,
        include: {
          testSeries: { select: { title: true } },
        },
      }),
      prisma.testAttempt.findMany({
        where: { userId },
        select: { testId: true },
      }),
    ]);

    return {
      courseEnrollments,
      enrolledSeriesCount: testSeriesEnrollments.length,
      attempts,
      candidateTests,
      allUserAttempts,
      notifications,
      unreadNotificationCount,
      certificatesCount,
      ordersCount,
    };
  }

  async findUserProfile(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        emailVerifiedAt: true,
        studentProfile: true,
      },
    });
  }

  async updateStudentProfile(
    userId: string,
    data: {
      fullName: string;
      phone: string | null;
      classGrade: string | null;
      academicSession: string | null;
      board: string | null;
      schoolName: string | null;
      city: string | null;
      state: string | null;
      displayName: string | null;
    },
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          fullName: data.fullName,
          phone: data.phone,
        },
      });

      await tx.studentProfile.upsert({
        where: { userId },
        create: {
          userId,
          classGrade: data.classGrade,
          academicSession: data.academicSession,
          board: data.board,
          schoolName: data.schoolName,
          city: data.city,
          state: data.state,
          displayName: data.displayName,
        },
        update: {
          classGrade: data.classGrade,
          academicSession: data.academicSession,
          board: data.board,
          schoolName: data.schoolName,
          city: data.city,
          state: data.state,
          displayName: data.displayName,
        },
      });

      return tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          emailVerifiedAt: true,
          studentProfile: true,
        },
      });
    });
  }

  async listStudentAssignments(userId: string) {
    const now = new Date();
    const enrollments = await prisma.courseEnrollment.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { courseId: true },
    });

    const courseIds = enrollments.map((e) => e.courseId);
    if (courseIds.length === 0) return [];

    return prisma.assignment.findMany({
      where: { courseId: { in: courseIds } },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      include: {
        course: { select: { id: true, title: true, slug: true } },
        submissions: {
          where: { userId },
        },
      },
    });
  }

  async findAssignmentAndEnrollment(userId: string, assignmentId: string) {
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        course: { select: { id: true, title: true, slug: true } },
      },
    });
    if (!assignment) return null;

    const now = new Date();
    const enrollment = await prisma.courseEnrollment.findFirst({
      where: {
        userId,
        courseId: assignment.courseId,
        status: 'ACTIVE',
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });

    const existingSubmission = await prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_userId: { assignmentId: assignment.id, userId },
      },
    });

    return { assignment, enrollment, existingSubmission };
  }

  async upsertAssignmentSubmission(params: {
    assignmentId: string;
    userId: string;
    submissionText: string | null;
    attachmentUrl: string | null;
  }) {
    return prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_userId: { assignmentId: params.assignmentId, userId: params.userId },
      },
      create: {
        assignmentId: params.assignmentId,
        userId: params.userId,
        submissionText: params.submissionText,
        attachmentUrl: params.attachmentUrl,
        submittedAt: new Date(),
      },
      update: {
        submissionText: params.submissionText,
        attachmentUrl: params.attachmentUrl,
        submittedAt: new Date(),
      },
    });
  }

  async listStudentCertificatesAndEligibility(userId: string) {
    const [issued, completedEnrollments] = await Promise.all([
      prisma.certificate.findMany({
        where: { userId },
        orderBy: { issuedAt: 'desc' },
        include: {
          user: { select: { fullName: true } },
          template: true,
          course: { select: { title: true } },
          testSeries: { select: { title: true } },
        },
      }),
      prisma.courseEnrollment.findMany({
        where: {
          userId,
          status: 'ACTIVE',
          progressPercent: { gte: new Prisma.Decimal(100) },
          course: { certificateEnabled: true, deletedAt: null },
        },
        include: {
          course: { select: { id: true, title: true, slug: true } },
        },
      }),
    ]);

    return { issued, completedEnrollments };
  }

  async findCourseForCertificate(userId: string, courseId: string) {
    const [enrollment, existingCertificate] = await Promise.all([
      prisma.courseEnrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              certificateEnabled: true,
              certificateTemplateId: true,
            },
          },
        },
      }),
      prisma.certificate.findFirst({
        where: { userId, courseId },
        include: {
          user: { select: { fullName: true } },
          template: true,
          course: { select: { title: true } },
          testSeries: { select: { title: true } },
        },
      }),
    ]);

    return { enrollment, existingCertificate };
  }

  async resolveOrCreateTemplate(preferredTemplateId: string | null) {
    if (preferredTemplateId) {
      const preferred = await prisma.certificateTemplate.findUnique({
        where: { id: preferredTemplateId },
      });
      if (preferred) return preferred;
    }

    const existingDefault = await prisma.certificateTemplate.findFirst({
      where: { isDefault: true },
    });
    if (existingDefault) return existingDefault;

    const anyTemplate = await prisma.certificateTemplate.findFirst();
    if (anyTemplate) return anyTemplate;

    return prisma.certificateTemplate.create({
      data: {
        name: 'Standard Completion Certificate',
        isDefault: true,
        layoutConfig: {
          titleText: 'Certificate of Completion',
          subtitleText:
            'This certifies that {{student_name}} has successfully completed {{item_title}}.',
        },
      },
    });
  }

  async createCertificate(data: {
    certificateNumber: string;
    userId: string;
    templateId: string;
    courseId: string;
    expiresAt: Date | null;
  }) {
    return prisma.certificate.create({
      data,
      include: {
        user: { select: { fullName: true } },
        template: true,
        course: { select: { title: true } },
        testSeries: { select: { title: true } },
      },
    });
  }

  async findCertificateByNumber(certificateNumber: string) {
    return prisma.certificate.findUnique({
      where: { certificateNumber },
      include: {
        user: { select: { fullName: true } },
        course: { select: { title: true } },
        testSeries: { select: { title: true } },
      },
    });
  }

  async createNotification(data: {
    userId: string;
    title: string;
    message: string;
    type: string;
    linkUrl: string;
  }) {
    return prisma.notification.create({ data });
  }
}

export const studentPortalRepository = new StudentPortalRepository();
