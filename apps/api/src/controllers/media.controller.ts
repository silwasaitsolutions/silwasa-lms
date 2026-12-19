import type { NextFunction, Request, Response } from 'express';
import type { MediaType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { mediaService } from '../services/media.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listMediaController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      mediaType?: MediaType;
      sortOrder: 'asc' | 'desc';
    };
    const result = await mediaService.listMedia(q);
    sendSuccess(res, result.items, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function uploadMediaController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const altText = typeof req.body?.altText === 'string' ? req.body.altText : undefined;
    const item = await mediaService.uploadFile(
      req.auth.user.id,
      req.file,
      altText,
      extractRequestContext(req),
    );
    sendSuccess(res, item, { statusCode: 201, message: 'Media uploaded successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function addExternalVideoController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const item = await mediaService.registerExternalVideo(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, item, { statusCode: 201, message: 'External video registered.' });
  } catch (error) {
    next(error);
  }
}

export async function updateMediaController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const item = await mediaService.updateMedia(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, item, { message: 'Media updated.' });
  } catch (error) {
    next(error);
  }
}

export async function replaceMediaController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const item = await mediaService.replaceFile(
      req.auth.user.id,
      String(req.params.id),
      req.file,
      extractRequestContext(req),
    );
    sendSuccess(res, item, { message: 'Media file replaced.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteMediaController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await mediaService.deleteMedia(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Media deleted.' });
  } catch (error) {
    next(error);
  }
}
