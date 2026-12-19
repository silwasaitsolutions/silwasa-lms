import type { NotificationSummary } from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { emailRepository } from '../repositories/email.repository.js';
import { auditService } from './audit.service.js';

type AuditCtx = {
  userId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function serializeNotification(row: {
  id: string;
  userId: string | null;
  title: string;
  message: string;
  type: string;
  linkUrl: string | null;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}): NotificationSummary {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    message: row.message,
    type: row.type,
    linkUrl: row.linkUrl,
    isRead: row.isRead,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class NotificationService {
  async listUserNotifications(
    userId: string,
    params: { page: number; pageSize: number; unreadOnly?: boolean },
  ) {
    const { items, total, unreadCount } = await emailRepository.listUserNotifications(
      userId,
      params,
    );
    return {
      items: items.map(serializeNotification),
      unreadCount,
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  async markAsRead(userId: string, notificationId: string): Promise<NotificationSummary> {
    const updated = await emailRepository.markNotificationRead(userId, notificationId);
    if (!updated) {
      throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
    }
    return serializeNotification(updated);
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const res = await emailRepository.markAllNotificationsRead(userId);
    return { updatedCount: res.count };
  }

  async listAdminNotifications(params: { page: number; pageSize: number; search?: string }) {
    const { items, total } = await emailRepository.listAdminNotifications(params);
    return {
      items: items.map((row) => ({
        ...serializeNotification(row),
        recipientName: row.user?.fullName ?? null,
        recipientEmail: row.user?.email ?? null,
      })),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  async sendAnnouncement(
    input: {
      title: string;
      message: string;
      type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ANNOUNCEMENT';
      linkUrl?: string | null;
      targetAudience: 'ALL_STUDENTS' | 'SINGLE_USER';
      userId?: string;
    },
    ctx: AuditCtx,
  ): Promise<{ recipientsCount: number }> {
    const link = input.linkUrl?.trim() ? input.linkUrl.trim() : null;

    let targetUserIds: string[] = [];
    if (input.targetAudience === 'SINGLE_USER') {
      if (!input.userId) {
        throw new AppError(
          'Target userId is required when targeting a single user.',
          400,
          'TARGET_USER_REQUIRED',
        );
      }
      const user = await emailRepository.findActiveUserById(input.userId);
      if (!user) {
        throw new AppError('Target student account not found.', 404, 'USER_NOT_FOUND');
      }
      targetUserIds = [user.id];
    } else {
      targetUserIds = await emailRepository.findActiveStudentUserIds();
    }

    if (targetUserIds.length > 0) {
      await emailRepository.createNotificationsBulk(
        targetUserIds.map((uid) => ({
          userId: uid,
          title: input.title,
          message: input.message,
          type: input.type,
          linkUrl: link,
        })),
      );
    }

    await auditService.log({
      userId: ctx.userId,
      action: 'NOTIFICATION_ANNOUNCEMENT_SENT',
      entityType: 'Notification',
      entityId: input.targetAudience === 'SINGLE_USER' ? targetUserIds[0] : 'ALL_STUDENTS',
      metadata: {
        title: input.title,
        type: input.type,
        recipientsCount: targetUserIds.length,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return { recipientsCount: targetUserIds.length };
  }

  async deleteNotification(notificationId: string, ctx: AuditCtx): Promise<void> {
    await emailRepository.deleteNotification(notificationId);
    await auditService.log({
      userId: ctx.userId,
      action: 'NOTIFICATION_DELETED',
      entityType: 'Notification',
      entityId: notificationId,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });
  }
}

export const notificationService = new NotificationService();
