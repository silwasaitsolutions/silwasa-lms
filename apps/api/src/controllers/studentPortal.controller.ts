import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { studentPortalService } from '../services/studentPortal.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getStudentOverviewController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const overview = await studentPortalService.getOverview(req.auth.user.id);
    sendSuccess(res, overview);
  } catch (error) {
    next(error);
  }
}

export async function getStudentProfileController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const profile = await studentPortalService.getProfile(req.auth.user.id);
    sendSuccess(res, profile);
  } catch (error) {
    next(error);
  }
}

export async function updateStudentProfileController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await studentPortalService.updateProfile(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Profile updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function listStudentAssignmentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const items = await studentPortalService.listAssignments(req.auth.user.id);
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function submitStudentAssignmentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const saved = await studentPortalService.submitAssignment(
      req.auth.user.id,
      String(req.params.assignmentId),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, saved, { message: 'Assignment submitted.' });
  } catch (error) {
    next(error);
  }
}

export async function listStudentCertificatesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const data = await studentPortalService.listCertificates(req.auth.user.id);
    sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function claimCourseCertificateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const cert = await studentPortalService.claimCourseCertificate(
      req.auth.user.id,
      String(req.params.courseId),
      extractRequestContext(req),
    );
    sendSuccess(res, cert, { statusCode: 201, message: 'Certificate generated!' });
  } catch (error) {
    next(error);
  }
}

export async function verifyPublicCertificateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await studentPortalService.verifyCertificatePublic(
      String(req.params.certificateNumber),
    );
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
}
