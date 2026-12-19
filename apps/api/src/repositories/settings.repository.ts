import type { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

export class SettingsRepository {
  async listAll() {
    return prisma.siteSetting.findMany({
      orderBy: [{ group: 'asc' }, { key: 'asc' }],
    });
  }

  async batchUpsert(
    items: Array<{
      key: string;
      group: string;
      value: Prisma.InputJsonValue;
      isPublic: boolean;
    }>,
  ) {
    return prisma.$transaction(
      items.map((item) =>
        prisma.siteSetting.upsert({
          where: { key: item.key },
          update: {
            group: item.group,
            value: item.value,
            isPublic: item.isPublic,
          },
          create: item,
        }),
      ),
    );
  }
}

export const settingsRepository = new SettingsRepository();
