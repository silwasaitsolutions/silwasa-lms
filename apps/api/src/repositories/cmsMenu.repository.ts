import type { MenuItemInput } from '@lms/shared';
import type { MenuLocation, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

async function insertMenuItemsRecursive(
  tx: Prisma.TransactionClient,
  menuId: string,
  items: MenuItemInput[],
  parentId: string | null,
): Promise<void> {
  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    if (!item) continue;
    const created = await tx.menuItem.create({
      data: {
        menuId,
        parentId,
        label: item.label,
        url: item.url,
        target: item.target ?? '_self',
        isMegaMenu: Boolean(item.isMegaMenu),
        displayOrder: idx,
      },
    });
    if (item.children && item.children.length > 0) {
      await insertMenuItemsRecursive(tx, menuId, item.children, created.id);
    }
  }
}

export class CmsMenuRepository {
  async listMenus() {
    return prisma.menu.findMany({
      include: {
        items: { orderBy: { displayOrder: 'asc' } },
      },
      orderBy: [{ location: 'asc' }, { name: 'asc' }],
    });
  }

  async findById(id: string) {
    return prisma.menu.findUnique({
      where: { id },
      include: {
        items: { orderBy: { displayOrder: 'asc' } },
      },
    });
  }

  async findBySlug(slug: string, excludeId?: string) {
    return prisma.menu.findFirst({
      where: {
        slug,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async createMenu(input: {
    name: string;
    slug: string;
    location: MenuLocation;
    isActive: boolean;
    items: MenuItemInput[];
  }) {
    return prisma.$transaction(async (tx) => {
      const menu = await tx.menu.create({
        data: {
          name: input.name,
          slug: input.slug,
          location: input.location,
          isActive: input.isActive,
        },
      });
      await insertMenuItemsRecursive(tx, menu.id, input.items, null);
      return tx.menu.findUniqueOrThrow({
        where: { id: menu.id },
        include: { items: { orderBy: { displayOrder: 'asc' } } },
      });
    });
  }

  async updateMenu(
    id: string,
    input: {
      name?: string;
      slug?: string;
      location?: MenuLocation;
      isActive?: boolean;
      items?: MenuItemInput[];
    },
  ) {
    return prisma.$transaction(async (tx) => {
      if (input.items !== undefined) {
        await tx.menuItem.deleteMany({ where: { menuId: id } });
        await insertMenuItemsRecursive(tx, id, input.items, null);
      }

      return tx.menu.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: { items: { orderBy: { displayOrder: 'asc' } } },
      });
    });
  }

  async deleteMenu(id: string): Promise<void> {
    await prisma.menu.delete({ where: { id } });
  }
}

export const cmsMenuRepository = new CmsMenuRepository();
