import { prisma } from '../config/database.js';

export class SiteConfigRepository {
  async getPublicSettings() {
    return prisma.siteSetting.findMany({
      where: { isPublic: true },
      orderBy: { key: 'asc' },
    });
  }

  async getActiveMenus() {
    return prisma.menu.findMany({
      where: { isActive: true, location: { in: ['HEADER', 'FOOTER'] } },
      include: {
        items: {
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
  }

  async getPublishedHomepage() {
    return prisma.page.findFirst({
      where: {
        isHomepage: true,
        status: 'PUBLISHED',
        deletedAt: null,
      },
      include: {
        sections: {
          where: { isEnabled: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
  }
}

export const siteConfigRepository = new SiteConfigRepository();
