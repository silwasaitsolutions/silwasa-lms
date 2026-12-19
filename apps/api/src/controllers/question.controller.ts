import type { NextFunction, Request, Response } from 'express';
import type { QuestionDifficulty, QuestionType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { questionService } from '../services/question.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listQuestionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      subjectId?: string;
      topicId?: string;
      questionType?: QuestionType;
      difficulty?: QuestionDifficulty;
      sortOrder: 'asc' | 'desc';
    };
    const result = await questionService.listQuestions(q);
    sendSuccess(res, result.questions, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function createQuestionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await questionService.createQuestion(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Question created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateQuestionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await questionService.updateQuestion(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Question updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteQuestionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await questionService.deleteQuestion(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Question deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function importQuestionsCsvController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const csvText =
      req.file?.buffer.toString('utf8') ??
      (typeof req.body?.csv === 'string' ? req.body.csv : '');
    if (!csvText.trim()) {
      throw new AppError('CSV file or text is required.', 400, 'CSV_REQUIRED');
    }
    const defaultSubjectId =
      typeof req.body?.subjectId === 'string' ? req.body.subjectId : undefined;
    const result = await questionService.importCsv(
      req.auth.user.id,
      csvText,
      defaultSubjectId,
      extractRequestContext(req),
    );
    sendSuccess(res, result, {
      statusCode: 201,
      message: `Imported ${result.importedCount} question(s).`,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportQuestionsCsvController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const csv = await questionService.exportCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="question-bank.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
}
