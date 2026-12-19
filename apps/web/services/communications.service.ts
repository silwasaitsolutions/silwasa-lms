import type {
  EmailConfigurationSummary,
  EmailLogSummary,
  EmailTemplateSummary,
  NotificationsPageResult,
  NotificationSummary,
  SmtpEncryptionKind,
  SmtpProviderKind,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

export type AdminNotificationItem = NotificationSummary & {
  recipientName: string | null;
  recipientEmail: string | null;
};

export const communicationsService = {
  // Admin SMTP & Email Config
  getEmailConfig: () => apiRequest<EmailConfigurationSummary | null>('/admin/email-config'),

  saveEmailConfig: (payload: {
    provider: SmtpProviderKind;
    isEnabled: boolean;
    host: string;
    port: number;
    username: string;
    password?: string;
    encryption: SmtpEncryptionKind;
    fromName: string;
    fromEmail: string;
    replyToEmail?: string | null;
  }) =>
    apiRequest<EmailConfigurationSummary>('/admin/email-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  sendTestEmail: (payload: { toEmail: string; subject?: string }) =>
    apiRequest<{ config: EmailConfigurationSummary; log: EmailLogSummary }>(
      '/admin/email-config/test',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  // Admin Email Templates
  listEmailTemplates: () => apiRequest<EmailTemplateSummary[]>('/admin/email-templates'),

  createEmailTemplate: (payload: {
    code: string;
    name: string;
    subject: string;
    htmlBody: string;
    textBody: string;
    isActive: boolean;
  }) =>
    apiRequest<EmailTemplateSummary>('/admin/email-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEmailTemplate: (
    id: string,
    payload: Partial<{
      name: string;
      subject: string;
      htmlBody: string;
      textBody: string;
      isActive: boolean;
    }>,
  ) =>
    apiRequest<EmailTemplateSummary>(`/admin/email-templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Admin Email Logs
  listEmailLogs: (page = 1, limit = 20, status = '', search = '') => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) qs.set('status', status);
    if (search.trim()) qs.set('search', search.trim());
    return apiRequestWithMeta<EmailLogSummary[]>(`/admin/email-logs?${qs.toString()}`);
  },

  retryEmailLog: (id: string) =>
    apiRequest<EmailLogSummary>(`/admin/email-logs/${id}/retry`, {
      method: 'POST',
    }),

  // Admin Announcements & Notifications
  listAdminNotifications: (page = 1, limit = 20, search = '') => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search.trim()) qs.set('search', search.trim());
    return apiRequestWithMeta<AdminNotificationItem[]>(`/admin/notifications?${qs.toString()}`);
  },

  sendAnnouncement: (payload: {
    title: string;
    message: string;
    type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ANNOUNCEMENT';
    linkUrl?: string | null;
    targetAudience: 'ALL_STUDENTS' | 'SINGLE_USER';
    userId?: string;
  }) =>
    apiRequest<{ recipientsCount: number }>('/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAdminNotification: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/notifications/${id}`, {
      method: 'DELETE',
    }),

  // Authenticated User / Student Notifications
  listMyNotifications: (page = 1, limit = 20, unreadOnly = false) => {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      ...(unreadOnly ? { unreadOnly: 'true' } : {}),
    });
    return apiRequestWithMeta<NotificationsPageResult>(`/notifications?${qs.toString()}`);
  },

  markNotificationRead: (id: string) =>
    apiRequest<NotificationSummary>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ updatedCount: number }>('/notifications/read-all', {
      method: 'POST',
    }),
};
