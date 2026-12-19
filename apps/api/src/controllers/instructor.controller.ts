import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { instructorService } from '../services/instructor.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listInstructorsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const instructors = await instructorService.listInstructors();
    sendSuccess(res, instructors);
  } catch (error) {
    next(error);
  }
}

export async function createInstructorController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await instructorService.createInstructor(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Instructor created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateInstructorController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await instructorService.updateInstructor(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Instructor updated.' });
  } catch (error) {
    next(error);
  }
}
