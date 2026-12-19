import type { SiteSettingRecord } from '@lms/shared';
import type { Prisma } from '@prisma/client';
import { settingsRepository } from '../repositories/settings.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

export class SettingsService {
  async listAll(): Promise<SiteSettingRecord[]> {
    const rows = await settingsRepository.listAll();
    return rows.map((row) => ({
      id: row.id,
      key: row.key,
      group: row.group,
      value: row.value,
      isPublic: row.isPublic,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async batchUpdate(
    actorUserId: string,
    settings: Array<{
      key: string;
      group: string;
      value: unknown;
      isPublic: boolean;
    }>,
    meta: RequestMeta,
  ): Promise<SiteSettingRecord[]> {
    const updated = await settingsRepository.batchUpsert(
      settings.map((s) => ({
        key: s.key,
        group: s.group,
        value: (s.value ?? null) as Prisma.InputJsonValue,
        isPublic: s.isPublic,
      })),
    );

    await auditService.log({
      userId: actorUserId,
      action: 'SITE_SETTINGS_UPDATED',
      entityType: 'SiteSetting',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { keys: settings.map((s) => s.key) },
    });

    return updated.map((row) => ({
      id: row.id,
      key: row.key,
      group: row.group,
      value: row.value,
      isPublic: row.isPublic,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }
}

export const settingsService = new SettingsService();
