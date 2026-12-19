import type { MenuItemInput, PublicMenu, PublicMenuItem } from '@lms/shared';
import type { MenuLocation } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { cmsMenuRepository } from '../repositories/cmsMenu.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

function buildMenuTree(
  items: Array<{
    id: string;
    parentId: string | null;
    label: string;
    url: string;
    target: string;
    isMegaMenu: boolean;
    displayOrder: number;
  }>,
): PublicMenuItem[] {
  const byParent = new Map<string | null, typeof items>();
  for (const item of items) {
    const list = byParent.get(item.parentId) ?? [];
    list.push(item);
    byParent.set(item.parentId, list);
  }

  const mapNode = (item: (typeof items)[number]): PublicMenuItem => ({
    id: item.id,
    label: item.label,
    url: item.url,
    target: item.target === '_blank' ? '_blank' : '_self',
    isMegaMenu: item.isMegaMenu,
    displayOrder: item.displayOrder,
    children: (byParent.get(item.id) ?? []).map(mapNode),
  });

  return (byParent.get(null) ?? []).map(mapNode);
}

function mapMenu(
  row: NonNullable<Awaited<ReturnType<typeof cmsMenuRepository.findById>>>,
): PublicMenu {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    location: row.location,
    isActive: row.isActive,
    items: buildMenuTree(row.items),
  };
}

export class CmsMenuService {
  async listMenus(): Promise<PublicMenu[]> {
    const rows = await cmsMenuRepository.listMenus();
    return rows.map(mapMenu);
  }

  async createMenu(
    actorUserId: string,
    input: {
      name: string;
      slug: string;
      location: MenuLocation;
      isActive: boolean;
      items: MenuItemInput[];
    },
    meta: RequestMeta,
  ): Promise<PublicMenu> {
    const existing = await cmsMenuRepository.findBySlug(input.slug);
    if (existing) {
      throw new AppError('A menu with this slug already exists.', 409, 'SLUG_EXISTS');
    }

    const created = await cmsMenuRepository.createMenu(input);

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_MENU_CREATED',
      entityType: 'Menu',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapMenu(created);
  }

  async updateMenu(
    actorUserId: string,
    id: string,
    input: Partial<{
      name: string;
      slug: string;
      location: MenuLocation;
      isActive: boolean;
      items: MenuItemInput[];
    }>,
    meta: RequestMeta,
  ): Promise<PublicMenu> {
    const existing = await cmsMenuRepository.findById(id);
    if (!existing) {
      throw new AppError('Menu not found.', 404, 'MENU_NOT_FOUND');
    }

    if (input.slug && input.slug !== existing.slug) {
      const slugConflict = await cmsMenuRepository.findBySlug(input.slug, id);
      if (slugConflict) {
        throw new AppError('Another menu already uses this slug.', 409, 'SLUG_EXISTS');
      }
    }

    const updated = await cmsMenuRepository.updateMenu(id, input);

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_MENU_UPDATED',
      entityType: 'Menu',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapMenu(updated);
  }

  async deleteMenu(actorUserId: string, id: string, meta: RequestMeta): Promise<void> {
    const existing = await cmsMenuRepository.findById(id);
    if (!existing) {
      throw new AppError('Menu not found.', 404, 'MENU_NOT_FOUND');
    }
    await cmsMenuRepository.deleteMenu(id);

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_MENU_DELETED',
      entityType: 'Menu',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export const cmsMenuService = new CmsMenuService();
