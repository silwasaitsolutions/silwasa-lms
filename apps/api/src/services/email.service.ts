import nodemailer from 'nodemailer';
import type {
  EmailConfigurationSummary,
  EmailLogStatusKind,
  EmailLogSummary,
  EmailTemplateSummary,
  SmtpEncryptionKind,
  SmtpProviderKind,
} from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { emailRepository } from '../repositories/email.repository.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import { DEFAULT_EMAIL_TEMPLATES } from '../utils/defaultEmailTemplates.js';
import { logger } from '../utils/logger.js';
import { auditService } from './audit.service.js';
import { emailDispatchService } from './emailDispatch.service.js';

type AuditCtx = {
  userId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

const MAX_AUTO_ATTEMPTS = 3;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderTemplateString(
  template: string,
  variables: Record<string, string>,
  isHtml: boolean,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, rawKey: string) => {
    const val = variables[rawKey];
    if (val === undefined) return '';
    return isHtml ? escapeHtml(val) : val;
  });
}

function serializeEmailConfig(row: {
  id: string;
  provider: string;
  isEnabled: boolean;
  host: string;
  port: number;
  username: string;
  encryptedPassword: string;
  encryption: string;
  fromName: string;
  fromEmail: string;
  replyToEmail: string | null;
  lastTestedAt: Date | null;
  lastTestSuccess: boolean | null;
  lastTestError: string | null;
  updatedAt: Date;
}): EmailConfigurationSummary {
  return {
    id: row.id,
    provider: row.provider as SmtpProviderKind,
    isEnabled: row.isEnabled,
    host: row.host,
    port: row.port,
    username: row.username,
    hasPassword: Boolean(row.encryptedPassword),
    encryption: row.encryption as SmtpEncryptionKind,
    fromName: row.fromName,
    fromEmail: row.fromEmail,
    replyToEmail: row.replyToEmail,
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    lastTestSuccess: row.lastTestSuccess,
    lastTestError: row.lastTestError,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeTemplate(row: {
  id: string;
  code: string;
  name: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  isActive: boolean;
  updatedAt: Date;
}): EmailTemplateSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    subject: row.subject,
    htmlBody: row.htmlBody,
    textBody: row.textBody,
    isActive: row.isActive,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeLog(row: {
  id: string;
  templateCode: string | null;
  toEmail: string;
  subject: string;
  status: string;
  attempts: number;
  errorMessage: string | null;
  sentAt: Date | null;
  createdAt: Date;
}): EmailLogSummary {
  return {
    id: row.id,
    templateCode: row.templateCode,
    toEmail: row.toEmail,
    subject: row.subject,
    status: row.status as EmailLogStatusKind,
    attempts: row.attempts,
    errorMessage: row.errorMessage,
    sentAt: row.sentAt ? row.sentAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class EmailService {
  private buildTransporter(config: {
    host: string;
    port: number;
    username: string;
    encryptedPassword: string;
    encryption: string;
  }) {
    const password = decryptSecret(config.encryptedPassword);
    return nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.encryption === 'SSL' || config.port === 465,
      requireTLS: config.encryption === 'TLS',
      ignoreTLS: config.encryption === 'NONE',
      auth: {
        user: config.username,
        pass: password,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  async getAdminConfig(): Promise<EmailConfigurationSummary | null> {
    const existing = await emailRepository.findEmailConfig();
    if (!existing) return null;
    return serializeEmailConfig(existing);
  }

  async saveConfig(
    input: {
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
    },
    ctx: AuditCtx,
  ): Promise<EmailConfigurationSummary> {
    const existing = await emailRepository.findEmailConfig();
    const newPassword = input.password?.trim() ?? '';

    if (!existing && !newPassword) {
      throw new AppError(
        'SMTP password or API key is required for initial configuration.',
        400,
        'SMTP_PASSWORD_REQUIRED',
      );
    }

    const encryptedPassword = newPassword
      ? encryptSecret(newPassword)
      : existing!.encryptedPassword;

    const connectionChanged =
      !existing ||
      existing.provider !== input.provider ||
      existing.host !== input.host ||
      existing.port !== input.port ||
      existing.username !== input.username ||
      existing.encryption !== input.encryption ||
      Boolean(newPassword);

    const saved = await emailRepository.upsertEmailConfig(existing?.id ?? null, {
      provider: input.provider,
      isEnabled: input.isEnabled,
      host: input.host,
      port: input.port,
      username: input.username,
      encryptedPassword,
      encryption: input.encryption,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      replyToEmail: input.replyToEmail?.trim() ? input.replyToEmail.trim() : null,
      resetVerification: connectionChanged,
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'EMAIL_CONFIG_UPDATED',
      entityType: 'EmailConfiguration',
      entityId: saved.id,
      metadata: {
        provider: saved.provider,
        host: saved.host,
        port: saved.port,
        isEnabled: saved.isEnabled,
        resetVerification: connectionChanged,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeEmailConfig(saved);
  }

  async sendTestEmail(
    input: { toEmail: string; subject?: string },
    ctx: AuditCtx,
  ): Promise<{ config: EmailConfigurationSummary; log: EmailLogSummary }> {
    const config = await emailRepository.findEmailConfig();
    if (!config) {
      throw new AppError(
        'Please save your SMTP configuration before testing email delivery.',
        400,
        'SMTP_NOT_CONFIGURED',
      );
    }

    const subject = input.subject?.trim() || `SMTP Verification Test (${config.provider})`;
    const log = await emailRepository.createEmailLog({
      templateCode: 'smtp_test',
      toEmail: input.toEmail,
      subject,
      status: 'QUEUED',
    });

    try {
      const transporter = this.buildTransporter(config);
      await transporter.verify();
      await transporter.sendMail({
        from: `"${config.fromName}" <${config.fromEmail}>`,
        replyTo: config.replyToEmail ?? undefined,
        to: input.toEmail,
        subject,
        html: `<p>Your <strong>${escapeHtml(config.provider)}</strong> SMTP connection succeeded.</p><p>Host: ${escapeHtml(config.host)}:${config.port} (${escapeHtml(config.encryption)})</p>`,
        text: `Your ${config.provider} SMTP connection succeeded. Host: ${config.host}:${config.port} (${config.encryption})`,
      });

      const updatedLog = await emailRepository.updateEmailLogStatus(log.id, {
        status: 'SENT',
        attempts: 1,
        errorMessage: null,
        sentAt: new Date(),
      });
      const updatedConfig = await emailRepository.updateEmailTestStatus(config.id, {
        success: true,
        errorMessage: null,
      });

      await auditService.log({
        userId: ctx.userId,
        action: 'EMAIL_SMTP_TEST_PASSED',
        entityType: 'EmailConfiguration',
        entityId: config.id,
        metadata: { toEmail: input.toEmail, provider: config.provider },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        config: serializeEmailConfig(updatedConfig),
        log: serializeLog(updatedLog),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 500) : 'SMTP test failed';
      await emailRepository.updateEmailLogStatus(log.id, {
        status: 'FAILED',
        attempts: 1,
        errorMessage: message,
      });
      await emailRepository.updateEmailTestStatus(config.id, {
        success: false,
        errorMessage: message,
      });
      await auditService.log({
        userId: ctx.userId,
        action: 'EMAIL_SMTP_TEST_FAILED',
        entityType: 'EmailConfiguration',
        entityId: config.id,
        metadata: { toEmail: input.toEmail, error: message },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });
      throw new AppError(`SMTP verification failed: ${message}`, 502, 'SMTP_TEST_FAILED');
    }
  }

  async ensureDefaultTemplates(): Promise<void> {
    for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
      await emailRepository.upsertDefaultEmailTemplate(tpl);
    }
  }

  async listTemplates(): Promise<EmailTemplateSummary[]> {
    await this.ensureDefaultTemplates();
    const rows = await emailRepository.listEmailTemplates();
    return rows.map(serializeTemplate);
  }

  async createTemplate(
    input: {
      code: string;
      name: string;
      subject: string;
      htmlBody: string;
      textBody: string;
      isActive: boolean;
    },
    ctx: AuditCtx,
  ): Promise<EmailTemplateSummary> {
    const existing = await emailRepository.findEmailTemplateByCode(input.code);
    if (existing) {
      throw new AppError(`Template code "${input.code}" already exists.`, 409, 'TEMPLATE_EXISTS');
    }

    const created = await emailRepository.createEmailTemplate({
      code: input.code.toLowerCase(),
      name: input.name,
      subject: input.subject,
      htmlBody: input.htmlBody,
      textBody: input.textBody,
      isActive: input.isActive,
    });

    await auditService.log({
      userId: ctx.userId,
      action: 'EMAIL_TEMPLATE_CREATED',
      entityType: 'EmailTemplate',
      entityId: created.id,
      metadata: { code: created.code },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeTemplate(created);
  }

  async updateTemplate(
    id: string,
    input: Partial<{
      name: string;
      subject: string;
      htmlBody: string;
      textBody: string;
      isActive: boolean;
    }>,
    ctx: AuditCtx,
  ): Promise<EmailTemplateSummary> {
    const existing = await emailRepository.findEmailTemplateById(id);
    if (!existing) {
      throw new AppError('Email template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    const updated = await emailRepository.updateEmailTemplate(id, input);
    await auditService.log({
      userId: ctx.userId,
      action: 'EMAIL_TEMPLATE_UPDATED',
      entityType: 'EmailTemplate',
      entityId: updated.id,
      metadata: { code: updated.code },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return serializeTemplate(updated);
  }

  async listEmailLogs(params: {
    page: number;
    pageSize: number;
    status?: EmailLogStatusKind;
    search?: string;
  }) {
    const { items, total } = await emailRepository.listEmailLogs(params);
    return {
      items: items.map(serializeLog),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  private async prepareMailBody(log: {
    id: string;
    templateCode: string | null;
    toEmail: string;
    subject: string;
  }): Promise<{ subject: string; html: string; text: string }> {
    const cached = emailDispatchService.getCachedPayload(log.id);
    const tpl = log.templateCode
      ? await emailRepository.findEmailTemplateByCode(log.templateCode)
      : null;
    const recipientUser = await emailRepository.findUserByEmail(log.toEmail).catch(() => null);

    const variables: Record<string, string> = {
      student_email: log.toEmail,
      student_name: recipientUser?.fullName || log.toEmail.split('@')[0] || 'Student',
      verification_link: cached?.previewText || '',
      reset_link: cached?.previewText || '',
      message: cached?.previewText || log.subject,
      ...(cached?.variables ?? {}),
    };

    if (tpl && tpl.isActive) {
      return {
        subject: renderTemplateString(tpl.subject, variables, false) || log.subject,
        html: renderTemplateString(tpl.htmlBody, variables, true),
        text: renderTemplateString(tpl.textBody, variables, false),
      };
    }

    const fallbackText = cached?.previewText || log.subject;
    return {
      subject: log.subject,
      html: `<p>${escapeHtml(fallbackText)}</p>`,
      text: fallbackText,
    };
  }

  async deliverQueuedEmail(emailLogId: string, isManualRetry = false): Promise<EmailLogSummary | null> {
    const log = await emailRepository.findEmailLogById(emailLogId);
    if (!log) return null;
    if (log.status === 'SENT') return serializeLog(log);

    const config = await emailRepository.findEmailConfig();
    const nextAttempt = log.attempts + 1;

    if (!config || !config.isEnabled) {
      const updated = await emailRepository.updateEmailLogStatus(log.id, {
        status: 'FAILED',
        attempts: nextAttempt,
        errorMessage: 'SMTP provider is not configured or is currently disabled.',
      });
      return serializeLog(updated);
    }

    await emailRepository.updateEmailLogStatus(log.id, {
      status: 'QUEUED',
      attempts: nextAttempt,
      errorMessage: null,
    });

    try {
      const rendered = await this.prepareMailBody(log);
      const transporter = this.buildTransporter(config);
      await transporter.sendMail({
        from: `"${config.fromName}" <${config.fromEmail}>`,
        replyTo: config.replyToEmail ?? undefined,
        to: log.toEmail,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });

      const sent = await emailRepository.updateEmailLogStatus(log.id, {
        status: 'SENT',
        attempts: nextAttempt,
        errorMessage: null,
        sentAt: new Date(),
      });
      emailDispatchService.clearCachedPayload(log.id);
      return serializeLog(sent);
    } catch (error) {
      const msg = error instanceof Error ? error.message.slice(0, 500) : 'SMTP send failed';
      const shouldAutoRetry = !isManualRetry && nextAttempt < MAX_AUTO_ATTEMPTS;

      const updated = await emailRepository.updateEmailLogStatus(log.id, {
        status: shouldAutoRetry ? 'QUEUED' : 'FAILED',
        attempts: nextAttempt,
        errorMessage: msg,
      });

      if (shouldAutoRetry) {
        const delayMs = nextAttempt * 2000;
        const timer = setTimeout(() => {
          void this.deliverQueuedEmail(emailLogId, false).catch((err) => {
            logger.warn('Scheduled email retry failed', {
              emailLogId,
              error: err instanceof Error ? err.message : 'Unknown error',
            });
          });
        }, delayMs);
        timer.unref?.();
      } else {
        emailDispatchService.clearCachedPayload(log.id);
      }

      return serializeLog(updated);
    }
  }

  async retryFailedEmail(emailLogId: string, ctx: AuditCtx): Promise<EmailLogSummary> {
    const log = await emailRepository.findEmailLogById(emailLogId);
    if (!log) {
      throw new AppError('Email log not found.', 404, 'EMAIL_LOG_NOT_FOUND');
    }
    if (log.status === 'SENT') {
      throw new AppError('This email has already been delivered.', 409, 'EMAIL_ALREADY_SENT');
    }

    const result = await this.deliverQueuedEmail(emailLogId, true);
    await auditService.log({
      userId: ctx.userId,
      action: 'EMAIL_MANUAL_RETRY',
      entityType: 'EmailLog',
      entityId: emailLogId,
      metadata: { toEmail: log.toEmail, resultStatus: result?.status ?? 'FAILED' },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    if (!result) {
      throw new AppError('Email log missing after retry.', 404, 'EMAIL_LOG_NOT_FOUND');
    }
    return result;
  }
}

export const emailService = new EmailService();
emailDispatchService.setDeliveryHandler(async (emailLogId) => {
  await emailService.deliverQueuedEmail(emailLogId, false);
});
