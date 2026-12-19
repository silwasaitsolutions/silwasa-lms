import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { settingsService } from '../services/settings.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listAdminSettingsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rows = await settingsService.listAll();
    sendSuccess(res, rows);
  } catch (error) {
    next(error);
  }
}

export async function batchUpdateSettingsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await settingsService.batchUpdate(
      req.auth.user.id,
      req.body.settings,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Settings saved successfully.' });
  } catch (error) {
    next(error);
  }
}
