import { Prisma } from '@prisma/client';
import type { EmailLogStatusKind, SmtpEncryptionKind, SmtpProviderKind } from '@lms/shared';
import { prisma } from '../config/database.js';

export class EmailRepository {
  async findEmailConfig() {
    return prisma.emailConfiguration.findFirst({
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertEmailConfig(
    existingId: string | null,
    data: {
      provider: SmtpProviderKind;
      isEnabled: boolean;
      host: string;
      port: number;
      username: string;
      encryptedPassword: string;
      encryption: SmtpEncryptionKind;
      fromName: string;
      fromEmail: string;
      replyToEmail: string | null;
      resetVerification?: boolean;
    },
  ) {
    const verificationResetFields = data.resetVerification
      ? {
          lastTestedAt: null,
          lastTestSuccess: null,
          lastTestError: null,
        }
      : {};

    if (existingId) {
      return prisma.emailConfiguration.update({
        where: { id: existingId },
        data: {
          provider: data.provider,
          isEnabled: data.isEnabled,
          host: data.host,
          port: data.port,
          username: data.username,
          encryptedPassword: data.encryptedPassword,
          encryption: data.encryption,
          fromName: data.fromName,
          fromEmail: data.fromEmail,
          replyToEmail: data.replyToEmail,
          ...verificationResetFields,
        },
      });
    }

    return prisma.emailConfiguration.create({
      data: {
        provider: data.provider,
        isEnabled: data.isEnabled,
        host: data.host,
        port: data.port,
        username: data.username,
        encryptedPassword: data.encryptedPassword,
        encryption: data.encryption,
        fromName: data.fromName,
        fromEmail: data.fromEmail,
        replyToEmail: data.replyToEmail,
      },
    });
  }

  async updateEmailTestStatus(
    configId: string,
    result: { success: boolean; errorMessage: string | null },
  ) {
    return prisma.emailConfiguration.update({
      where: { id: configId },
      data: {
        lastTestedAt: new Date(),
        lastTestSuccess: result.success,
        lastTestError: result.errorMessage,
      },
    });
  }

  async listEmailTemplates() {
    return prisma.emailTemplate.findMany({
      orderBy: { code: 'asc' },
    });
  }

  async findEmailTemplateById(id: string) {
    return prisma.emailTemplate.findUnique({ where: { id } });
  }

  async findEmailTemplateByCode(code: string) {
    return prisma.emailTemplate.findUnique({ where: { code: code.toLowerCase() } });
  }

  async upsertDefaultEmailTemplate(tpl: {
    code: string;
    name: string;
    subject: string;
    htmlBody: string;
    textBody: string;
  }) {
    return prisma.emailTemplate.upsert({
      where: { code: tpl.code },
      update: {},
      create: {
        code: tpl.code,
        name: tpl.name,
        subject: tpl.subject,
        htmlBody: tpl.htmlBody,
        textBody: tpl.textBody,
        isActive: true,
      },
    });
  }

  async createEmailTemplate(data: {
    code: string;
    name: string;
    subject: string;
    htmlBody: string;
    textBody: string;
    isActive: boolean;
  }) {
    return prisma.emailTemplate.create({ data });
  }

  async updateEmailTemplate(
    id: string,
    data: Partial<{
      name: string;
      subject: string;
      htmlBody: string;
      textBody: string;
      isActive: boolean;
    }>,
  ) {
    return prisma.emailTemplate.update({ where: { id }, data });
  }

  async listEmailLogs(params: {
    page: number;
    pageSize: number;
    status?: EmailLogStatusKind;
    search?: string;
  }) {
    const where: Prisma.EmailLogWhereInput = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.search
        ? {
            OR: [
              { toEmail: { contains: params.search } },
              { subject: { contains: params.search } },
              { templateCode: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.emailLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      prisma.emailLog.count({ where }),
    ]);

    return { items, total };
  }

  async findEmailLogById(id: string) {
    return prisma.emailLog.findUnique({ where: { id } });
  }

  async createEmailLog(data: {
    templateCode?: string | null;
    toEmail: string;
    subject: string;
    status?: EmailLogStatusKind;
  }) {
    return prisma.emailLog.create({
      data: {
        templateCode: data.templateCode ?? null,
        toEmail: data.toEmail,
        subject: data.subject,
        status: data.status ?? 'QUEUED',
      },
    });
  }

  async updateEmailLogStatus(
    id: string,
    data: {
      status: EmailLogStatusKind;
      attempts?: number;
      errorMessage?: string | null;
      sentAt?: Date | null;
    },
  ) {
    return prisma.emailLog.update({ where: { id }, data });
  }

  async findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { id: true, fullName: true, email: true },
    });
  }

  // Notifications & Announcements
  async listUserNotifications(
    userId: string,
    params: { page: number; pageSize: number; unreadOnly?: boolean },
  ) {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(params.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { items, total, unreadCount };
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) return null;
    if (existing.isRead) return existing;
    return prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllNotificationsRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async listAdminNotifications(params: { page: number; pageSize: number; search?: string }) {
    const where: Prisma.NotificationWhereInput = params.search
      ? {
          OR: [
            { title: { contains: params.search } },
            { message: { contains: params.search } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          user: { select: { fullName: true, email: true } },
        },
      }),
      prisma.notification.count({ where }),
    ]);

    return { items, total };
  }

  async findActiveStudentUserIds() {
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        roles: { some: { role: { code: 'STUDENT' } } },
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }

  async findActiveUserById(userId: string) {
    return prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, fullName: true, email: true },
    });
  }

  async createNotificationsBulk(
    rows: Array<{
      userId: string | null;
      title: string;
      message: string;
      type: string;
      linkUrl?: string | null;
    }>,
  ) {
    return prisma.notification.createMany({
      data: rows.map((row) => ({
        userId: row.userId,
        title: row.title,
        message: row.message,
        type: row.type,
        linkUrl: row.linkUrl ?? null,
      })),
    });
  }

  async deleteNotification(id: string) {
    return prisma.notification.delete({ where: { id } });
  }
}

export const emailRepository = new EmailRepository();
