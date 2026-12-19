import type { NextFunction, Request, Response } from 'express';
import type { PricingType, PublishStatus, TestType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { testSeriesService } from '../services/testSeries.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listAdminTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      status?: PublishStatus;
      categoryId?: string;
      pricingType?: PricingType;
      sortOrder: 'asc' | 'desc';
    };
    const result = await testSeriesService.listAdminTestSeries(q, req.auth?.user);
    sendSuccess(res, result.testSeries, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function getAdminTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const item = await testSeriesService.getAdminTestSeriesById(
      String(req.params.id),
      req.auth?.user,
    );
    sendSuccess(res, item);
  } catch (error) {
    next(error);
  }
}

export async function createTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await testSeriesService.createTestSeries(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
      req.auth.user,
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Test series created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await testSeriesService.updateTestSeries(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
      req.auth.user,
    );
    sendSuccess(res, updated, { message: 'Test series updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await testSeriesService.deleteTestSeries(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
      req.auth.user,
    );
    sendSuccess(res, { deleted: true }, { message: 'Test series deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function listPublicTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      categorySlug?: string;
      pricingType?: PricingType;
      sortOrder: 'asc' | 'desc';
    };
    const result = await testSeriesService.listPublicTestSeries(q);
    sendSuccess(res, result.testSeries, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function getPublicTestSeriesBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const item = await testSeriesService.getPublicTestSeriesBySlug(String(req.params.slug));
    sendSuccess(res, item);
  } catch (error) {
    next(error);
  }
}

export async function enrollFreeTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await testSeriesService.enrollFreeTestSeries(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, result, { statusCode: 201, message: 'Enrolled in test series.' });
  } catch (error) {
    next(error);
  }
}

export async function listStudentTestSeriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const rows = await testSeriesService.listStudentTestSeries(req.auth.user.id);
    sendSuccess(res, rows);
  } catch (error) {
    next(error);
  }
}

// Tests
export async function listAdminTestsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      testSeriesId?: string;
      status?: PublishStatus;
      testType?: TestType;
      isFree?: boolean;
      sortOrder: 'asc' | 'desc';
    };
    const result = await testSeriesService.listAdminTests(q, req.auth?.user);
    sendSuccess(res, result.tests, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function listPublicPracticeTestsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      testType?: TestType;
      sortOrder: 'asc' | 'desc';
    };
    const result = await testSeriesService.listPublicPracticeTests(q);
    sendSuccess(res, result.tests, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function getAdminTestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const test = await testSeriesService.getAdminTestById(String(req.params.id), req.auth?.user);
    sendSuccess(res, test);
  } catch (error) {
    next(error);
  }
}

export async function createTestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await testSeriesService.createTest(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Test created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateTestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await testSeriesService.updateTest(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
      req.auth.user,
    );
    sendSuccess(res, updated, { message: 'Test updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteTestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await testSeriesService.deleteTest(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
      req.auth.user,
    );
    sendSuccess(res, { deleted: true }, { message: 'Test deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function createTestSectionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const sec = await testSeriesService.createTestSection(String(req.params.testId), req.body);
    sendSuccess(res, sec, { statusCode: 201, message: 'Section added.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteTestSectionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await testSeriesService.deleteTestSection(String(req.params.sectionId));
    sendSuccess(res, { deleted: true });
  } catch (error) {
    next(error);
  }
}

export async function assignTestQuestionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await testSeriesService.assignQuestions(
      String(req.params.testId),
      req.body.items,
    );
    sendSuccess(res, updated, { message: 'Questions assigned to test.' });
  } catch (error) {
    next(error);
  }
}

export async function removeTestQuestionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await testSeriesService.removeQuestion(
      String(req.params.testId),
      String(req.params.questionId),
    );
    sendSuccess(res, updated, { message: 'Question removed from test.' });
  } catch (error) {
    next(error);
  }
}
