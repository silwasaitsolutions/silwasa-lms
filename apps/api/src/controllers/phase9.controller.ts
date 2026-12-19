import type { NextFunction, Request, Response } from 'express';
import type { ReportDatasetType, ReportExportFormat } from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { adminOperationsService } from '../services/adminOperations.service.js';
import { extractRequestContext } from '../services/audit.service.js';
import { reportsService } from '../services/reports.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getAdminAnalyticsReportController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const report = await reportsService.getAnalyticsReport(req.auth.user, {
      startDate,
      endDate,
    });
    sendSuccess(res, report);
  } catch (error) {
    next(error);
  }
}

export async function exportAdminReportController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const q = req.query as unknown as {
      type: ReportDatasetType;
      format: ReportExportFormat;
      startDate?: string;
      endDate?: string;
    };
    const file = await reportsService.exportReport(req.auth.user, q);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.status(200).send(file.buffer);
  } catch (error) {
    next(error);
  }
}

export async function listAuditLogsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await adminOperationsService.listAuditLogs({
      page,
      limit,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      action: typeof req.query.action === 'string' ? req.query.action : undefined,
      entityType: typeof req.query.entityType === 'string' ? req.query.entityType : undefined,
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    });
    sendSuccess(res, result.items, {
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.limit)),
      },
    });
  } catch (error) {
    next(error);
  }
}

// Assignments
export async function listAdminAssignmentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const items = await adminOperationsService.listAssignments(req.auth.user, courseId);
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function createAdminAssignmentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await adminOperationsService.createAssignment(
      req.auth.user,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Assignment created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminAssignmentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await adminOperationsService.updateAssignment(
      req.auth.user,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Assignment updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminAssignmentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await adminOperationsService.deleteAssignment(
      req.auth.user,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Assignment deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function listAssignmentSubmissionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const items = await adminOperationsService.listSubmissions(
      req.auth.user,
      String(req.params.id),
    );
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function gradeAssignmentSubmissionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await adminOperationsService.gradeSubmission(
      req.auth.user,
      String(req.params.submissionId),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Submission graded.' });
  } catch (error) {
    next(error);
  }
}

// Certificates Admin
export async function listAdminCertificateTemplatesController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await adminOperationsService.listTemplates();
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function createAdminCertificateTemplateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await adminOperationsService.createTemplate(
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Certificate template created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminCertificateTemplateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await adminOperationsService.updateTemplate(
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Certificate template updated.' });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCertificatesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const result = await adminOperationsService.listIssuedCertificates({ page, limit, search });
    sendSuccess(res, result.items, {
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.limit)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function issueAdminCertificateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await adminOperationsService.issueCertificateManual(
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Certificate issued.' });
  } catch (error) {
    next(error);
  }
}

export async function revokeAdminCertificateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await adminOperationsService.revokeCertificate(
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Certificate revoked.' });
  } catch (error) {
    next(error);
  }
}
