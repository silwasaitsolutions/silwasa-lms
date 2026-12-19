import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { cmsMenuService } from '../services/cmsMenu.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listMenusController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const menus = await cmsMenuService.listMenus();
    sendSuccess(res, menus);
  } catch (error) {
    next(error);
  }
}

export async function createMenuController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const menu = await cmsMenuService.createMenu(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, menu, { statusCode: 201, message: 'Menu created successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function updateMenuController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const menu = await cmsMenuService.updateMenu(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, menu, { message: 'Menu updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteMenuController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await cmsMenuService.deleteMenu(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Menu deleted.' });
  } catch (error) {
    next(error);
  }
}
