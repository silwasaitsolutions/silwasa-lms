import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { notificationService } from '../services/notification.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listMyNotificationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.limit ?? 20);
    const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === '1';

    const result = await notificationService.listUserNotifications(req.auth.user.id, {
      page,
      pageSize,
      unreadOnly,
    });
    sendSuccess(
      res,
      { items: result.items, unreadCount: result.unreadCount },
      {
        meta: {
          page: result.page,
          limit: result.pageSize,
          total: result.total,
          totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
        },
      },
    );
  } catch (error) {
    next(error);
  }
}

export async function markNotificationReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await notificationService.markAsRead(
      req.auth.user.id,
      String(req.params.id),
    );
    sendSuccess(res, updated);
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await notificationService.markAllAsRead(req.auth.user.id);
    sendSuccess(res, result, { message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
}

export async function listAdminNotificationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.limit ?? 20);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const result = await notificationService.listAdminNotifications({ page, pageSize, search });
    sendSuccess(res, result.items, {
      meta: {
        page: result.page,
        limit: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function sendAdminAnnouncementController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await notificationService.sendAnnouncement(
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, result, {
      statusCode: 201,
      message: `Notification sent to ${result.recipientsCount} recipient(s).`,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminNotificationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await notificationService.deleteNotification(
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Notification deleted.' });
  } catch (error) {
    next(error);
  }
}
