import type { NextFunction, Request, Response } from 'express';
import { extractRequestContext } from '../services/audit.service.js';
import { emailService } from '../services/email.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getAdminEmailConfigController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const config = await emailService.getAdminConfig();
    sendSuccess(res, config);
  } catch (error) {
    next(error);
  }
}

export async function saveAdminEmailConfigController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const saved = await emailService.saveConfig(req.body, extractRequestContext(req));
    sendSuccess(res, saved, {
      message: 'SMTP configuration saved. Run Test Connection & Send Email to verify delivery.',
    });
  } catch (error) {
    next(error);
  }
}

export async function testAdminEmailConfigController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await emailService.sendTestEmail(req.body, extractRequestContext(req));
    sendSuccess(res, result, { message: 'SMTP connection verified and test email sent.' });
  } catch (error) {
    next(error);
  }
}

export async function listEmailTemplatesController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await emailService.listTemplates();
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
}

export async function createEmailTemplateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await emailService.createTemplate(req.body, extractRequestContext(req));
    sendSuccess(res, created, { statusCode: 201, message: 'Email template created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateEmailTemplateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await emailService.updateTemplate(
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Email template updated.' });
  } catch (error) {
    next(error);
  }
}

export async function listEmailLogsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.limit ?? 20);
    const status =
      typeof req.query.status === 'string'
        ? (req.query.status as Parameters<typeof emailService.listEmailLogs>[0]['status'])
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const result = await emailService.listEmailLogs({ page, pageSize, status, search });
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

export async function retryEmailLogController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await emailService.retryFailedEmail(
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, updated, {
      message:
        updated.status === 'SENT'
          ? 'Email delivered successfully.'
          : 'Retry attempted; see status and error details.',
    });
  } catch (error) {
    next(error);
  }
}
