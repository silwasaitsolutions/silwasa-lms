import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { examService } from '../services/exam.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function startExamAttemptController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const state = await examService.startOrResumeAttempt(
      req.auth.user,
      String(req.params.testId),
      extractRequestContext(req),
    );
    sendSuccess(res, state, { statusCode: 201 });
  } catch (error) {
    next(error);
  }
}

export async function getExamAttemptStateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const state = await examService.getAttemptState(
      req.auth.user,
      String(req.params.attemptId),
      extractRequestContext(req),
    );
    sendSuccess(res, state);
  } catch (error) {
    next(error);
  }
}

export async function saveExamAnswerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await examService.saveAnswer(
      req.auth.user,
      String(req.params.attemptId),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
}

export async function submitExamAttemptController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const autoSubmitted = Boolean(req.body?.autoSubmitted);
    const result = await examService.submitAttempt(
      req.auth.user,
      String(req.params.attemptId),
      autoSubmitted,
      extractRequestContext(req),
    );
    sendSuccess(res, result, { message: 'Examination submitted.' });
  } catch (error) {
    next(error);
  }
}

export async function getExamResultController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await examService.getAttemptResult(
      req.auth.user,
      String(req.params.attemptId),
    );
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
}

export async function listStudentAttemptsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const history = await examService.listStudentAttempts(req.auth.user.id);
    sendSuccess(res, history);
  } catch (error) {
    next(error);
  }
}

export async function getPublicLeaderboardController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      testId?: string;
      period: 'all' | 'weekly' | 'monthly';
      limit: number;
    };
    const entries = await examService.getLeaderboard(q);
    sendSuccess(res, entries);
  } catch (error) {
    next(error);
  }
}
