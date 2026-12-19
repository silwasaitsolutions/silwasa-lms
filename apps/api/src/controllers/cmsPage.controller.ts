import type { NextFunction, Request, Response } from 'express';
import type { PublishStatus } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { cmsPageService } from '../services/cmsPage.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listAdminPagesController(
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
      sortOrder: 'asc' | 'desc';
    };
    const result = await cmsPageService.listPages(q);
    sendSuccess(res, result.pages, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function getAdminPageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = await cmsPageService.getPageById(String(req.params.id));
    sendSuccess(res, page);
  } catch (error) {
    next(error);
  }
}

export async function createAdminPageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await cmsPageService.createPage(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Page created successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminPageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await cmsPageService.updatePage(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Page saved successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function duplicateAdminPageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const duplicated = await cmsPageService.duplicatePage(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, duplicated, { statusCode: 201, message: 'Page duplicated.' });
  } catch (error) {
    next(error);
  }
}

export async function setHomepageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await cmsPageService.setHomepage(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Homepage updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminPageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await cmsPageService.deletePage(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Page deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function getPublicPageBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = await cmsPageService.getPublishedPageBySlug(String(req.params.slug));
    sendSuccess(res, page);
  } catch (error) {
    next(error);
  }
}

export async function getPublicSitemapUrlsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const urls = await cmsPageService.getSitemapEntries();
    sendSuccess(res, urls);
  } catch (error) {
    next(error);
  }
}
