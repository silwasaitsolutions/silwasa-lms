import type { NextFunction, Request, Response } from 'express';
import type { CategoryTargetType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { taxonomyService } from '../services/taxonomy.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listPublicCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const targetType = req.query.targetType as CategoryTargetType | undefined;
    const tree = await taxonomyService.listCategories({
      targetType,
      includeInactive: false,
      asTree: true,
    });
    sendSuccess(res, tree);
  } catch (error) {
    next(error);
  }
}

export async function listAdminCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      targetType?: CategoryTargetType;
      includeInactive: boolean;
    };
    const items = await taxonomyService.listCategories({
      targetType: q.targetType,
      includeInactive: q.includeInactive ?? true,
      asTree: false,
    });
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function createCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await taxonomyService.createCategory(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Category created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await taxonomyService.updateCategory(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Category updated.' });
  } catch (error) {
    next(error);
  }
}

export async function reorderCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await taxonomyService.reorderCategories(req.body.orderedIds);
    sendSuccess(res, { reordered: true });
  } catch (error) {
    next(error);
  }
}

export async function deleteCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const reassignTo =
      typeof req.query.reassignToCategoryId === 'string'
        ? req.query.reassignToCategoryId
        : undefined;
    await taxonomyService.deleteCategory(
      req.auth.user.id,
      String(req.params.id),
      reassignTo,
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Category deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function listSubjectsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const includeInactive = req.query.includeInactive !== 'false';
    const subjects = await taxonomyService.listSubjects(includeInactive);
    sendSuccess(res, subjects);
  } catch (error) {
    next(error);
  }
}

export async function createSubjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await taxonomyService.createSubject(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Subject created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateSubjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await taxonomyService.updateSubject(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Subject updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteSubjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await taxonomyService.deleteSubject(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Subject deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function createTopicController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await taxonomyService.createTopic(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Topic created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateTopicController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await taxonomyService.updateTopic(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Topic updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteTopicController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await taxonomyService.deleteTopic(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Topic deleted.' });
  } catch (error) {
    next(error);
  }
}
