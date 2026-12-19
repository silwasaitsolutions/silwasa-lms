import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { jobQueue } from '../jobs/queue.js';
import { logger } from '../utils/logger.js';

export type QueueEmailInput = {
  templateCode: string;
  toEmail: string;
  subject: string;
  previewText?: string;
  variables?: Record<string, string>;
};

export type CachedEmailPayload = {
  previewText?: string;
  variables?: Record<string, string>;
};

const pendingPayloads = new Map<string, CachedEmailPayload>();
let deliveryHandler: ((emailLogId: string) => Promise<void>) | null = null;

jobQueue.register<{ emailLogId: string }>('email.dispatch', async (payload) => {
  if (deliveryHandler) {
    await deliveryHandler(payload.emailLogId);
  }
});

/**
 * Records an EmailLog row and enqueues async non-blocking SMTP delivery.
 */
export class EmailDispatchService {
  setDeliveryHandler(handler: (emailLogId: string) => Promise<void>): void {
    deliveryHandler = handler;
  }

  getCachedPayload(emailLogId: string): CachedEmailPayload | undefined {
    return pendingPayloads.get(emailLogId);
  }

  clearCachedPayload(emailLogId: string): void {
    pendingPayloads.delete(emailLogId);
  }

  async queueEmail(input: QueueEmailInput): Promise<void> {
    try {
      const log = await prisma.emailLog.create({
        data: {
          templateCode: input.templateCode.toLowerCase(),
          toEmail: input.toEmail,
          subject: input.subject,
          status: 'QUEUED',
        },
      });

      pendingPayloads.set(log.id, {
        previewText: input.previewText,
        variables: input.variables,
      });

      jobQueue.enqueue('email.dispatch', {
        emailLogId: log.id,
        templateCode: input.templateCode,
        toEmail: input.toEmail,
      });

      if (env.NODE_ENV === 'development') {
        logger.info('Queued outbound email', {
          emailLogId: log.id,
          templateCode: input.templateCode,
          toEmail: input.toEmail,
          subject: input.subject,
        });
      }
    } catch (error) {
      logger.warn('Failed to enqueue email log', {
        templateCode: input.templateCode,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
}

export const emailDispatchService = new EmailDispatchService();
