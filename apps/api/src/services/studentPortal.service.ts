import crypto from 'node:crypto';
import type {
  PublicCertificateVerification,
  StudentAssignmentItem,
  StudentCertificateItem,
  StudentCertificatesResponse,
  StudentOverviewData,
} from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { studentPortalRepository } from '../repositories/studentPortal.repository.js';
import { auditService } from './audit.service.js';
import { emailDispatchService } from './emailDispatch.service.js';

type AuditCtx = {
  userId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function serializeCertificate(cert: {
  id: string;
  certificateNumber: string;
  courseId: string | null;
  testSeriesId: string | null;
  issuedAt: Date;
  expiresAt: Date | null;
  user: { fullName: string };
  template: {
    name: string;
    logoUrl: string | null;
    signatureUrl: string | null;
    backgroundUrl: string | null;
  };
  course: { title: string } | null;
  testSeries: { title: string } | null;
}): StudentCertificateItem {
  return {
    id: cert.id,
    certificateNumber: cert.certificateNumber,
    title: cert.course?.title ?? cert.testSeries?.title ?? 'Program Completion',
    itemType: cert.courseId ? 'COURSE' : 'TEST_SERIES',
    studentName: cert.user.fullName,
    templateName: cert.template.name,
    logoUrl: cert.template.logoUrl,
    signatureUrl: cert.template.signatureUrl,
    backgroundUrl: cert.template.backgroundUrl,
    issuedAt: cert.issuedAt.toISOString(),
    expiresAt: cert.expiresAt ? cert.expiresAt.toISOString() : null,
  };
}

export class StudentPortalService {
  async getOverview(userId: string): Promise<StudentOverviewData> {
    const raw = await studentPortalRepository.findOverviewData(userId);
    const now = new Date();

    const activeCourses = raw.courseEnrollments
      .filter((enr) => !enr.expiresAt || enr.expiresAt > now || Number(enr.progressPercent) >= 100)
      .map((enr) => {
        const totalLessons = enr.course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
        const completedLessons = enr.lessonProgress.length;
        const progressPercent = Number(enr.progressPercent);
        return {
          enrollmentId: enr.id,
          courseId: enr.courseId,
          title: enr.course.title,
          slug: enr.course.slug,
          thumbnailUrl: enr.course.thumbnailUrl,
          progressPercent,
          completedLessons,
          totalLessons,
          expiresAt: enr.expiresAt ? enr.expiresAt.toISOString() : null,
        };
      });

    const completedCount = activeCourses.filter((c) => c.progressPercent >= 100).length;
    const inProgressCount = activeCourses.filter((c) => c.progressPercent < 100).length;

    const publishedAttempts = raw.attempts.filter((a) => {
      if (!a.result) return false;
      return (
        a.test.immediateResult ||
        (a.test.resultPublishAt !== null && a.test.resultPublishAt <= now)
      );
    });

    const scores = publishedAttempts.map((a) => Number(a.result!.percentageScore));
    const accuracies = publishedAttempts.map((a) => Number(a.result!.accuracyPercent));

    const averageScorePercent =
      scores.length > 0 ? round2(scores.reduce((s, x) => s + x, 0) / scores.length) : 0;
    const bestScorePercent = scores.length > 0 ? round2(Math.max(...scores)) : 0;
    const overallAccuracyPercent =
      accuracies.length > 0
        ? round2(accuracies.reduce((s, x) => s + x, 0) / accuracies.length)
        : 0;

    const scoreTrend = [...publishedAttempts]
      .slice(0, 8)
      .reverse()
      .map((a) => ({
        attemptId: a.id,
        testTitle: a.test.title,
        percentageScore: Number(a.result!.percentageScore),
        accuracyPercent: Number(a.result!.accuracyPercent),
        submittedAt: (a.submittedAt ?? a.createdAt).toISOString(),
      }));

    const recentResults = publishedAttempts.slice(0, 5).map((a) => ({
      attemptId: a.id,
      testId: a.testId,
      testTitle: a.test.title,
      marksObtained: Number(a.result!.marksObtained),
      totalMarks: Number(a.result!.totalMarks),
      percentageScore: Number(a.result!.percentageScore),
      accuracyPercent: Number(a.result!.accuracyPercent),
      rank: a.result!.rank,
      isPassed: a.result!.isPassed,
      submittedAt: (a.submittedAt ?? a.createdAt).toISOString(),
    }));

    const attemptsByTest = new Map<string, number>();
    for (const a of raw.allUserAttempts) {
      attemptsByTest.set(a.testId, (attemptsByTest.get(a.testId) ?? 0) + 1);
    }

    const upcomingExams = raw.candidateTests
      .map((t) => ({
        id: t.id,
        title: t.title,
        slug: t.slug,
        durationMinutes: t.durationMinutes,
        totalQuestions: t.totalQuestions,
        maximumMarks: Number(t.maximumMarks),
        startsAt: t.startsAt ? t.startsAt.toISOString() : null,
        endsAt: t.endsAt ? t.endsAt.toISOString() : null,
        attemptsUsed: attemptsByTest.get(t.id) ?? 0,
        attemptLimit: t.attemptLimit,
        testSeriesTitle: t.testSeries?.title ?? null,
      }))
      .filter((t) => t.attemptsUsed < t.attemptLimit)
      .slice(0, 6);

    return {
      coursesSummary: {
        totalEnrolled: activeCourses.length,
        inProgress: inProgressCount,
        completed: completedCount,
        items: activeCourses.slice(0, 6),
      },
      examsSummary: {
        enrolledTestSeries: raw.enrolledSeriesCount,
        testsAttempted: raw.attempts.length,
        averageScorePercent,
        bestScorePercent,
        overallAccuracyPercent,
        scoreTrend,
      },
      recentResults,
      upcomingExams,
      recentNotifications: raw.notifications.map((n) => ({
        id: n.id,
        userId: n.userId,
        title: n.title,
        message: n.message,
        type: n.type,
        linkUrl: n.linkUrl,
        isRead: n.isRead,
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
      })),
      unreadNotificationCount: raw.unreadNotificationCount,
      certificatesCount: raw.certificatesCount,
      ordersCount: raw.ordersCount,
    };
  }

  async getProfile(userId: string) {
    const profile = await studentPortalRepository.findUserProfile(userId);
    if (!profile) {
      throw new AppError('Student profile not found.', 404, 'USER_NOT_FOUND');
    }
    return profile;
  }

  async updateProfile(
    userId: string,
    input: {
      fullName: string;
      phone?: string | null;
      classGrade?: string | null;
      academicSession?: string | null;
      board?: string | null;
      schoolName?: string | null;
      city?: string | null;
      state?: string | null;
      displayName?: string | null;
    },
    ctx: AuditCtx,
  ) {
    const norm = (val?: string | null) => (val && val.trim() ? val.trim() : null);
    const updated = await studentPortalRepository.updateStudentProfile(userId, {
      fullName: input.fullName.trim(),
      phone: norm(input.phone),
      classGrade: norm(input.classGrade),
      academicSession: norm(input.academicSession),
      board: norm(input.board),
      schoolName: norm(input.schoolName),
      city: norm(input.city),
      state: norm(input.state),
      displayName: norm(input.displayName),
    });

    await auditService.log({
      userId: ctx.userId ?? userId,
      action: 'STUDENT_PROFILE_UPDATED',
      entityType: 'StudentProfile',
      entityId: userId,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return updated;
  }

  async listAssignments(userId: string): Promise<StudentAssignmentItem[]> {
    const rows = await studentPortalRepository.listStudentAssignments(userId);
    return rows.map((row) => {
      const sub = row.submissions[0] ?? null;
      return {
        id: row.id,
        courseId: row.courseId,
        courseTitle: row.course.title,
        courseSlug: row.course.slug,
        title: row.title,
        instructions: row.instructions,
        maxMarks: Number(row.maxMarks),
        dueDate: row.dueDate ? row.dueDate.toISOString() : null,
        submission: sub
          ? {
              id: sub.id,
              submissionText: sub.submissionText,
              attachmentUrl: sub.attachmentUrl,
              marksObtained: sub.marksObtained !== null ? Number(sub.marksObtained) : null,
              feedback: sub.feedback,
              submittedAt: sub.submittedAt.toISOString(),
              gradedAt: sub.gradedAt ? sub.gradedAt.toISOString() : null,
            }
          : null,
      };
    });
  }

  async submitAssignment(
    userId: string,
    assignmentId: string,
    input: { submissionText?: string; attachmentUrl?: string | null },
    ctx: AuditCtx,
  ) {
    const found = await studentPortalRepository.findAssignmentAndEnrollment(userId, assignmentId);
    if (!found) {
      throw new AppError('Assignment not found.', 404, 'ASSIGNMENT_NOT_FOUND');
    }
    if (!found.enrollment) {
      throw new AppError(
        'Active course enrollment is required to submit this assignment.',
        403,
        'ENROLLMENT_REQUIRED',
      );
    }
    if (found.existingSubmission?.gradedAt) {
      throw new AppError(
        'This assignment has already been graded and cannot be edited.',
        409,
        'ASSIGNMENT_ALREADY_GRADED',
      );
    }

    const saved = await studentPortalRepository.upsertAssignmentSubmission({
      assignmentId,
      userId,
      submissionText: input.submissionText?.trim() || null,
      attachmentUrl: input.attachmentUrl?.trim() || null,
    });

    await auditService.log({
      userId: ctx.userId ?? userId,
      action: 'ASSIGNMENT_SUBMITTED',
      entityType: 'AssignmentSubmission',
      entityId: saved.id,
      metadata: { assignmentId, courseId: found.assignment.courseId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return {
      id: saved.id,
      submissionText: saved.submissionText,
      attachmentUrl: saved.attachmentUrl,
      marksObtained: saved.marksObtained !== null ? Number(saved.marksObtained) : null,
      feedback: saved.feedback,
      submittedAt: saved.submittedAt.toISOString(),
      gradedAt: saved.gradedAt ? saved.gradedAt.toISOString() : null,
    };
  }

  async listCertificates(userId: string): Promise<StudentCertificatesResponse> {
    const { issued, completedEnrollments } =
      await studentPortalRepository.listStudentCertificatesAndEligibility(userId);

    const issuedCourseIds = new Set(
      issued.map((c) => c.courseId).filter((id): id is string => Boolean(id)),
    );

    const eligibleCourses = completedEnrollments
      .filter((enr) => !issuedCourseIds.has(enr.courseId))
      .map((enr) => ({
        courseId: enr.courseId,
        courseTitle: enr.course.title,
        courseSlug: enr.course.slug,
        completedAt: enr.completedAt ? enr.completedAt.toISOString() : null,
      }));

    return {
      issued: issued.map(serializeCertificate),
      eligibleCourses,
    };
  }

  async claimCourseCertificate(
    userId: string,
    courseId: string,
    ctx: AuditCtx,
  ): Promise<StudentCertificateItem> {
    const { enrollment, existingCertificate } =
      await studentPortalRepository.findCourseForCertificate(userId, courseId);

    if (existingCertificate) {
      return serializeCertificate(existingCertificate);
    }
    if (!enrollment || enrollment.status !== 'ACTIVE') {
      throw new AppError('Active course enrollment not found.', 403, 'ENROLLMENT_REQUIRED');
    }
    if (!enrollment.course.certificateEnabled) {
      throw new AppError(
        'Certificates are not enabled for this course.',
        400,
        'CERTIFICATE_NOT_ENABLED',
      );
    }
    if (Number(enrollment.progressPercent) < 100 && !enrollment.completedAt) {
      throw new AppError(
        'Complete all lessons in the course before claiming your certificate.',
        400,
        'COURSE_NOT_COMPLETED',
      );
    }

    const template = await studentPortalRepository.resolveOrCreateTemplate(
      enrollment.course.certificateTemplateId,
    );
    const certNumber = `CERT-${new Date().getFullYear()}-${crypto
      .randomBytes(4)
      .toString('hex')
      .toUpperCase()}`;
    const expiresAt = template.validityDays
      ? new Date(Date.now() + template.validityDays * 86_400_000)
      : null;

    const created = await studentPortalRepository.createCertificate({
      certificateNumber: certNumber,
      userId,
      templateId: template.id,
      courseId: enrollment.course.id,
      expiresAt,
    });

    await studentPortalRepository.createNotification({
      userId,
      title: 'Certificate Issued!',
      message: `Your completion certificate (${created.certificateNumber}) for ${enrollment.course.title} is ready to download.`,
      type: 'SUCCESS',
      linkUrl: '/student/certificates',
    });

    await emailDispatchService.queueEmail({
      templateCode: 'certificate_issued',
      toEmail: enrollment.user.email,
      subject: `Certificate Issued: ${enrollment.course.title}`,
      variables: {
        student_name: enrollment.user.fullName,
        student_email: enrollment.user.email,
        course_name: enrollment.course.title,
      },
    });

    await auditService.log({
      userId: ctx.userId ?? userId,
      action: 'CERTIFICATE_ISSUED',
      entityType: 'Certificate',
      entityId: created.id,
      metadata: { certificateNumber: created.certificateNumber, courseId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeCertificate(created);
  }

  async verifyCertificatePublic(certificateNumber: string): Promise<PublicCertificateVerification> {
    const cert = await studentPortalRepository.findCertificateByNumber(
      certificateNumber.trim().toUpperCase(),
    );
    if (!cert) {
      throw new AppError('Certificate not found or invalid ID.', 404, 'CERTIFICATE_NOT_FOUND');
    }

    const isExpired = Boolean(cert.expiresAt && cert.expiresAt < new Date());
    return {
      valid: !isExpired,
      certificateNumber: cert.certificateNumber,
      studentName: cert.user.fullName,
      itemTitle: cert.course?.title ?? cert.testSeries?.title ?? 'LMS Program',
      itemType: cert.courseId ? 'COURSE' : 'TEST_SERIES',
      issuedAt: cert.issuedAt.toISOString(),
      expiresAt: cert.expiresAt ? cert.expiresAt.toISOString() : null,
      isExpired,
    };
  }
}

export const studentPortalService = new StudentPortalService();
