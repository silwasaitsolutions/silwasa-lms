import type { Request } from 'express';
import { auditRepository, type CreateAuditLogInput } from '../repositories/audit.repository.js';
import { logger } from '../utils/logger.js';

export function extractRequestContext(req: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  return {
    ipAddress: req.ip ?? req.socket.remoteAddress ?? null,
    userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
  };
}

export class AuditService {
  async log(input: CreateAuditLogInput): Promise<void> {
    try {
      await auditRepository.createLog(input);
    } catch (error) {
      logger.warn('Failed to write audit log', {
        action: input.action,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
}

export const auditService = new AuditService();
