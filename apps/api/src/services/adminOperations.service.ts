import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type {
  AdminAssignmentSubmissionItem,
  AdminAssignmentSummary,
  AdminCertificateTemplateItem,
  AdminIssuedCertificateItem,
  AuditLogEntry,
  AuthUser,
} from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { adminOperationsRepository } from '../repositories/adminOperations.repository.js';
import { studentPortalRepository } from '../repositories/studentPortal.repository.js';
import {
  assertInstructorResourceAccess,
  resolveInstructorScope,
} from '../utils/instructorScope.js';
import { auditService } from './audit.service.js';
import { emailDispatchService } from './emailDispatch.service.js';

type AuditCtx = {
  userId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function serializeAssignment(row: {
  id: string;
  courseId: string;
  lessonId: string | null;
  title: string;
  instructions: string;
  maxMarks: Prisma.Decimal;
  dueDate: Date | null;
  createdAt: Date;
  course: { title: string };
  submissions: Array<{ id: string; gradedAt: Date | null }>;
}): AdminAssignmentSummary {
  return {
    id: row.id,
    courseId: row.courseId,
    courseTitle: row.course.title,
    lessonId: row.lessonId,
    title: row.title,
    instructions: row.instructions,
    maxMarks: Number(row.maxMarks),
    dueDate: row.dueDate ? row.dueDate.toISOString() : null,
    submissionsCount: row.submissions.length,
    gradedCount: row.submissions.filter((s) => Boolean(s.gradedAt)).length,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeTemplate(row: {
  id: string;
  name: string;
  logoUrl: string | null;
  signatureUrl: string | null;
  backgroundUrl: string | null;
  layoutConfig: Prisma.JsonValue;
  validityDays: number | null;
  isDefault: boolean;
  createdAt: Date;
  _count: { certificates: number };
}): AdminCertificateTemplateItem {
  const cfg =
    row.layoutConfig && typeof row.layoutConfig === 'object' && !Array.isArray(row.layoutConfig)
      ? (row.layoutConfig as { titleText?: string; subtitleText?: string })
      : {};
  return {
    id: row.id,
    name: row.name,
    logoUrl: row.logoUrl,
    signatureUrl: row.signatureUrl,
    backgroundUrl: row.backgroundUrl,
    layoutConfig: {
      titleText: cfg.titleText,
      subtitleText: cfg.subtitleText,
    },
    validityDays: row.validityDays,
    isDefault: row.isDefault,
    certificatesCount: row._count.certificates,
    createdAt: row.createdAt.toISOString(),
  };
}

export class AdminOperationsService {
  async listAuditLogs(params: {
    page: number;
    limit: number;
    search?: string;
    action?: string;
    entityType?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const startDate = params.startDate ? new Date(params.startDate) : undefined;
    const endDate = params.endDate ? new Date(params.endDate) : undefined;
    const { items, total } = await adminOperationsRepository.listAuditLogs({
      page: params.page,
      limit: params.limit,
      search: params.search,
      action: params.action,
      entityType: params.entityType,
      startDate: startDate && !Number.isNaN(startDate.getTime()) ? startDate : undefined,
      endDate: endDate && !Number.isNaN(endDate.getTime()) ? endDate : undefined,
    });

    return {
      items: items.map(
        (log): AuditLogEntry => ({
          id: log.id,
          userId: log.userId,
          actorName: log.user?.fullName ?? null,
          actorEmail: log.user?.email ?? null,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          ipAddress: log.ipAddress,
          userAgent: log.userAgent,
          metadata: log.metadata,
          createdAt: log.createdAt.toISOString(),
        }),
      ),
      total,
      page: params.page,
      limit: params.limit,
    };
  }

  // Assignments
  async listAssignments(actorUser: AuthUser, courseId?: string): Promise<AdminAssignmentSummary[]> {
    const instructorId = await resolveInstructorScope(actorUser);
    const rows = await adminOperationsRepository.listAdminAssignments({
      courseId,
      instructorId,
    });
    return rows.map(serializeAssignment);
  }

  async createAssignment(
    actorUser: AuthUser,
    input: {
      courseId: string;
      lessonId?: string | null;
      title: string;
      instructions: string;
      maxMarks: number;
      dueDate?: string | null;
    },
    ctx: AuditCtx,
  ): Promise<AdminAssignmentSummary> {
    const course = await adminOperationsRepository.findCourseOwner(input.courseId);
    if (!course) {
      throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    }
    await assertInstructorResourceAccess(actorUser, course.instructorId, 'course assignments');

    const created = await adminOperationsRepository.createAssignment({
      courseId: input.courseId,
      lessonId: input.lessonId?.trim() ? input.lessonId.trim() : null,
      title: input.title,
      instructions: input.instructions,
      maxMarks: input.maxMarks,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
    });

    await auditService.log({
      userId: ctx.userId ?? actorUser.id,
      action: 'ASSIGNMENT_CREATED',
      entityType: 'Assignment',
      entityId: created.id,
      metadata: { courseId: created.courseId, title: created.title },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeAssignment(created);
  }

  async updateAssignment(
    actorUser: AuthUser,
    id: string,
    input: {
      title?: string;
      instructions?: string;
      maxMarks?: number;
      dueDate?: string | null;
    },
    ctx: AuditCtx,
  ): Promise<AdminAssignmentSummary> {
    const existing = await adminOperationsRepository.findAssignmentById(id);
    if (!existing) {
      throw new AppError('Assignment not found.', 404, 'ASSIGNMENT_NOT_FOUND');
    }
    await assertInstructorResourceAccess(actorUser, existing.course.instructorId, 'assignments');

    const updated = await adminOperationsRepository.updateAssignment(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
      ...(input.maxMarks !== undefined ? { maxMarks: input.maxMarks } : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
    });

    await auditService.log({
      userId: ctx.userId ?? actorUser.id,
      action: 'ASSIGNMENT_UPDATED',
      entityType: 'Assignment',
      entityId: id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeAssignment(updated);
  }

  async deleteAssignment(actorUser: AuthUser, id: string, ctx: AuditCtx): Promise<void> {
    const existing = await adminOperationsRepository.findAssignmentById(id);
    if (!existing) {
      throw new AppError('Assignment not found.', 404, 'ASSIGNMENT_NOT_FOUND');
    }
    await assertInstructorResourceAccess(actorUser, existing.course.instructorId, 'assignments');
    await adminOperationsRepository.deleteAssignment(id);

    await auditService.log({
      userId: ctx.userId ?? actorUser.id,
      action: 'ASSIGNMENT_DELETED',
      entityType: 'Assignment',
      entityId: id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });
  }

  async listSubmissions(
    actorUser: AuthUser,
    assignmentId: string,
  ): Promise<AdminAssignmentSubmissionItem[]> {
    const assignment = await adminOperationsRepository.findAssignmentById(assignmentId);
    if (!assignment) {
      throw new AppError('Assignment not found.', 404, 'ASSIGNMENT_NOT_FOUND');
    }
    await assertInstructorResourceAccess(actorUser, assignment.course.instructorId, 'assignments');

    const rows = await adminOperationsRepository.listAssignmentSubmissions(assignmentId);
    return rows.map((sub) => ({
      id: sub.id,
      assignmentId: sub.assignmentId,
      userId: sub.userId,
      studentName: sub.user.fullName,
      studentEmail: sub.user.email,
      submissionText: sub.submissionText,
      attachmentUrl: sub.attachmentUrl,
      marksObtained: sub.marksObtained !== null ? Number(sub.marksObtained) : null,
      feedback: sub.feedback,
      submittedAt: sub.submittedAt.toISOString(),
      gradedAt: sub.gradedAt ? sub.gradedAt.toISOString() : null,
    }));
  }

  async gradeSubmission(
    actorUser: AuthUser,
    submissionId: string,
    input: { marksObtained: number; feedback?: string | null },
    ctx: AuditCtx,
  ): Promise<AdminAssignmentSubmissionItem> {
    const existing = await adminOperationsRepository.findSubmissionById(submissionId);
    if (!existing) {
      throw new AppError('Assignment submission not found.', 404, 'SUBMISSION_NOT_FOUND');
    }
    await assertInstructorResourceAccess(
      actorUser,
      existing.assignment.course.instructorId,
      'assignment submissions',
    );

    const maxMarks = Number(existing.assignment.maxMarks);
    if (input.marksObtained > maxMarks) {
      throw new AppError(
        `Marks obtained cannot exceed maximum marks (${maxMarks}).`,
        400,
        'MARKS_EXCEED_MAX',
      );
    }

    const updated = await adminOperationsRepository.gradeSubmissionTransaction({
      submissionId,
      userId: existing.userId,
      assignmentTitle: existing.assignment.title,
      maxMarks,
      marksObtained: input.marksObtained,
      feedback: input.feedback?.trim() ? input.feedback.trim() : null,
    });

    await auditService.log({
      userId: ctx.userId ?? actorUser.id,
      action: 'ASSIGNMENT_GRADED',
      entityType: 'AssignmentSubmission',
      entityId: submissionId,
      metadata: { marksObtained: input.marksObtained, maxMarks },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return {
      id: updated.id,
      assignmentId: updated.assignmentId,
      userId: updated.userId,
      studentName: updated.user.fullName,
      studentEmail: updated.user.email,
      submissionText: updated.submissionText,
      attachmentUrl: updated.attachmentUrl,
      marksObtained: updated.marksObtained !== null ? Number(updated.marksObtained) : null,
      feedback: updated.feedback,
      submittedAt: updated.submittedAt.toISOString(),
      gradedAt: updated.gradedAt ? updated.gradedAt.toISOString() : null,
    };
  }

  // Certificates Admin
  async listTemplates(): Promise<AdminCertificateTemplateItem[]> {
    const rows = await adminOperationsRepository.listCertificateTemplates();
    return rows.map(serializeTemplate);
  }

  async createTemplate(
    input: {
      name: string;
      logoUrl?: string | null;
      signatureUrl?: string | null;
      backgroundUrl?: string | null;
      titleText: string;
      subtitleText: string;
      validityDays?: number | null;
      isDefault: boolean;
    },
    ctx: AuditCtx,
  ): Promise<AdminCertificateTemplateItem> {
    const created = await adminOperationsRepository.createCertificateTemplate({
      name: input.name,
      logoUrl: input.logoUrl?.trim() ? input.logoUrl.trim() : null,
      signatureUrl: input.signatureUrl?.trim() ? input.signatureUrl.trim() : null,
      backgroundUrl: input.backgroundUrl?.trim() ? input.backgroundUrl.trim() : null,
      layoutConfig: {
        titleText: input.titleText,
        subtitleText: input.subtitleText,
      },
      validityDays: input.validityDays ?? null,
      isDefault: input.isDefault,
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'CERTIFICATE_TEMPLATE_CREATED',
      entityType: 'CertificateTemplate',
      entityId: created.id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeTemplate(created);
  }

  async updateTemplate(
    id: string,
    input: Partial<{
      name: string;
      logoUrl: string | null;
      signatureUrl: string | null;
      backgroundUrl: string | null;
      titleText: string;
      subtitleText: string;
      validityDays: number | null;
      isDefault: boolean;
    }>,
    ctx: AuditCtx,
  ): Promise<AdminCertificateTemplateItem> {
    const existing = await adminOperationsRepository.findCertificateTemplateById(id);
    if (!existing) {
      throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    const oldLayout =
      existing.layoutConfig &&
      typeof existing.layoutConfig === 'object' &&
      !Array.isArray(existing.layoutConfig)
        ? (existing.layoutConfig as { titleText?: string; subtitleText?: string })
        : {};

    const updated = await adminOperationsRepository.updateCertificateTemplate(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.logoUrl !== undefined
        ? { logoUrl: input.logoUrl?.trim() ? input.logoUrl.trim() : null }
        : {}),
      ...(input.signatureUrl !== undefined
        ? { signatureUrl: input.signatureUrl?.trim() ? input.signatureUrl.trim() : null }
        : {}),
      ...(input.backgroundUrl !== undefined
        ? { backgroundUrl: input.backgroundUrl?.trim() ? input.backgroundUrl.trim() : null }
        : {}),
      ...(input.titleText !== undefined || input.subtitleText !== undefined
        ? {
            layoutConfig: {
              titleText: input.titleText ?? oldLayout.titleText ?? 'Certificate of Completion',
              subtitleText:
                input.subtitleText ??
                oldLayout.subtitleText ??
                'This certifies that {{student_name}} completed {{item_title}}.',
            },
          }
        : {}),
      ...(input.validityDays !== undefined ? { validityDays: input.validityDays } : {}),
      ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'CERTIFICATE_TEMPLATE_UPDATED',
      entityType: 'CertificateTemplate',
      entityId: id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeTemplate(updated);
  }

  async listIssuedCertificates(params: { page: number; limit: number; search?: string }) {
    const { items, total } = await adminOperationsRepository.listAdminCertificates(params);
    return {
      items: items.map(
        (c): AdminIssuedCertificateItem => ({
          id: c.id,
          certificateNumber: c.certificateNumber,
          userId: c.userId,
          studentName: c.user.fullName,
          studentEmail: c.user.email,
          title: c.course?.title ?? c.testSeries?.title ?? 'LMS Program',
          itemType: c.courseId ? 'COURSE' : 'TEST_SERIES',
          templateName: c.template.name,
          issuedAt: c.issuedAt.toISOString(),
          expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
        }),
      ),
      total,
      page: params.page,
      limit: params.limit,
    };
  }

  async issueCertificateManual(
    input: {
      userId: string;
      templateId: string;
      courseId?: string | null;
      testSeriesId?: string | null;
    },
    ctx: AuditCtx,
  ): Promise<AdminIssuedCertificateItem> {
    const [user, template] = await Promise.all([
      adminOperationsRepository.findUserByIdForCertificate(input.userId),
      adminOperationsRepository.findCertificateTemplateById(input.templateId),
    ]);
    if (!user) throw new AppError('Student user not found.', 404, 'USER_NOT_FOUND');
    if (!template) {
      throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    const certNumber = `CERT-${new Date().getFullYear()}-${crypto
      .randomBytes(4)
      .toString('hex')
      .toUpperCase()}`;
    const expiresAt = template.validityDays
      ? new Date(Date.now() + template.validityDays * 86_400_000)
      : null;

    const created = await adminOperationsRepository.createCertificateAdmin({
      certificateNumber: certNumber,
      userId: user.id,
      templateId: template.id,
      courseId: input.courseId?.trim() || null,
      testSeriesId: input.testSeriesId?.trim() || null,
      expiresAt,
    });

    const itemTitle = created.course?.title ?? created.testSeries?.title ?? 'LMS Program';

    await studentPortalRepository.createNotification({
      userId: user.id,
      title: 'Certificate Issued!',
      message: `Certificate (${created.certificateNumber}) for ${itemTitle} has been issued to you.`,
      type: 'SUCCESS',
      linkUrl: '/student/certificates',
    });

    await emailDispatchService.queueEmail({
      templateCode: 'certificate_issued',
      toEmail: user.email,
      subject: `Certificate Issued: ${itemTitle}`,
      variables: {
        student_name: user.fullName,
        student_email: user.email,
        course_name: itemTitle,
      },
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'CERTIFICATE_MANUAL_ISSUED',
      entityType: 'Certificate',
      entityId: created.id,
      metadata: { certificateNumber: created.certificateNumber, userId: user.id },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return {
      id: created.id,
      certificateNumber: created.certificateNumber,
      userId: created.userId,
      studentName: created.user.fullName,
      studentEmail: created.user.email,
      title: itemTitle,
      itemType: created.courseId ? 'COURSE' : 'TEST_SERIES',
      templateName: created.template.name,
      issuedAt: created.issuedAt.toISOString(),
      expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
    };
  }

  async revokeCertificate(id: string, ctx: AuditCtx): Promise<void> {
    await adminOperationsRepository.deleteCertificate(id);
    await auditService.log({
      userId: ctx.userId,
      action: 'CERTIFICATE_REVOKED',
      entityType: 'Certificate',
      entityId: id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });
  }
}

export const adminOperationsService = new AdminOperationsService();
