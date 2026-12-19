import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { emailDispatchService } from '../services/emailDispatch.service.js';
import { siteConfigService } from '../services/siteConfig.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getPublicSiteConfigController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const config = await siteConfigService.getPublicSiteConfig();
    sendSuccess(res, config);
  } catch (error) {
    next(error);
  }
}

export async function submitContactFormController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { name, email, subject, message } = req.body as {
      name: string;
      email: string;
      subject: string;
      message: string;
    };

    const contactEmailSetting = await prisma.siteSetting.findUnique({
      where: { key: 'general.contactEmail' },
    });
    const recipient =
      typeof contactEmailSetting?.value === 'string' && contactEmailSetting.value
        ? contactEmailSetting.value
        : 'support@lmsplatform.local';

    await emailDispatchService.queueEmail({
      templateCode: 'admin_notification',
      toEmail: recipient,
      subject: `[Contact Inquiry] ${subject}`,
      previewText: `From: ${name} (${email}) — ${message}`,
      variables: {
        student_name: name,
        student_email: email,
        message,
      },
    });

    sendSuccess(
      res,
      { submitted: true },
      { statusCode: 201, message: 'Thank you for contacting us. Your message has been received.' },
    );
  } catch (error) {
    next(error);
  }
}
