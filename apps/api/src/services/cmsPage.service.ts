import type {
  AdminPageDetail,
  AdminPageSummary,
  PageBlockType,
  PageSectionBlock,
  PaginationMeta,
  PublicPageSummary,
} from '@lms/shared';
import type { Prisma, PublishStatus } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { cmsPageRepository } from '../repositories/cmsPage.repository.js';
import { sanitizeCustomCss, sanitizeSectionConfig } from '../utils/sanitize.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

function mapSections(
  sections: Array<{
    id: string;
    blockType: string;
    title: string | null;
    isEnabled: boolean;
    displayOrder: number;
    config: Prisma.JsonValue;
  }>,
): PageSectionBlock[] {
  return sections.map((s) => ({
    id: s.id,
    type: s.blockType as PageBlockType,
    title: s.title ?? undefined,
    isEnabled: s.isEnabled,
    displayOrder: s.displayOrder,
    config:
      typeof s.config === 'object' && s.config !== null
        ? (s.config as Record<string, unknown>)
        : {},
  }));
}

function mapPageDetail(
  page: NonNullable<Awaited<ReturnType<typeof cmsPageRepository.findById>>>,
): AdminPageDetail {
  return {
    id: page.id,
    title: page.title,
    slug: page.slug,
    isHomepage: page.isHomepage,
    status: page.status,
    publishedAt: page.publishedAt ? page.publishedAt.toISOString() : null,
    scheduledAt: page.scheduledAt ? page.scheduledAt.toISOString() : null,
    customCss: page.customCss,
    seoTitle: page.seoTitle,
    metaDescription: page.metaDescription,
    metaKeywords: page.metaKeywords,
    canonicalUrl: page.canonicalUrl,
    ogTitle: page.ogTitle,
    ogDescription: page.ogDescription,
    ogImage: page.ogImage,
    robotsIndex: page.robotsIndex,
    robotsFollow: page.robotsFollow,
    createdAt: page.createdAt.toISOString(),
    updatedAt: page.updatedAt.toISOString(),
    sections: mapSections(page.sections),
  };
}

export class CmsPageService {
  async listPages(query: {
    page: number;
    limit: number;
    search?: string;
    status?: PublishStatus;
    sortOrder: 'asc' | 'desc';
  }): Promise<{ pages: AdminPageSummary[]; meta: PaginationMeta }> {
    const { items, total } = await cmsPageRepository.listPages(query);
    return {
      pages: items.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        isHomepage: p.isHomepage,
        status: p.status,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        scheduledAt: p.scheduledAt ? p.scheduledAt.toISOString() : null,
        seoTitle: p.seoTitle,
        updatedAt: p.updatedAt.toISOString(),
        sectionCount: p._count.sections,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getPageById(id: string): Promise<AdminPageDetail> {
    const page = await cmsPageRepository.findById(id);
    if (!page) {
      throw new AppError('Page not found.', 404, 'PAGE_NOT_FOUND');
    }
    return mapPageDetail(page);
  }

  async getPublishedPageBySlug(slug: string): Promise<PublicPageSummary> {
    const page = await cmsPageRepository.findPublishedBySlug(slug);
    if (!page) {
      throw new AppError('Page not found.', 404, 'PAGE_NOT_FOUND');
    }
    return {
      id: page.id,
      title: page.title,
      slug: page.slug,
      isHomepage: page.isHomepage,
      customCss: page.customCss,
      seoTitle: page.seoTitle,
      metaDescription: page.metaDescription,
      metaKeywords: page.metaKeywords,
      canonicalUrl: page.canonicalUrl,
      ogTitle: page.ogTitle,
      ogDescription: page.ogDescription,
      ogImage: page.ogImage,
      robotsIndex: page.robotsIndex,
      robotsFollow: page.robotsFollow,
      sections: mapSections(page.sections),
    };
  }

  async getSitemapEntries() {
    const pages = await cmsPageRepository.listPublishedSitemapPages();
    return pages.map((p) => ({
      slug: p.slug,
      isHomepage: p.isHomepage,
      updatedAt: p.updatedAt.toISOString(),
    }));
  }

  async createPage(
    actorUserId: string,
    input: {
      title: string;
      slug: string;
      status: PublishStatus;
      scheduledAt?: string | null;
      seoTitle?: string | null;
      metaDescription?: string | null;
      metaKeywords?: string | null;
      canonicalUrl?: string | null;
      ogTitle?: string | null;
      ogDescription?: string | null;
      ogImage?: string | null;
      robotsIndex: boolean;
      robotsFollow: boolean;
      customCss?: string | null;
      sections: PageSectionBlock[];
    },
    meta: RequestMeta,
  ): Promise<AdminPageDetail> {
    const existingSlug = await cmsPageRepository.findBySlug(input.slug);
    if (existingSlug) {
      throw new AppError('A page with this slug already exists.', 409, 'SLUG_EXISTS');
    }

    const created = await cmsPageRepository.createPage({
      title: input.title,
      slug: input.slug,
      status: input.status,
      publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      seoTitle: input.seoTitle ?? null,
      metaDescription: input.metaDescription ?? null,
      metaKeywords: input.metaKeywords ?? null,
      canonicalUrl: input.canonicalUrl ?? null,
      ogTitle: input.ogTitle ?? null,
      ogDescription: input.ogDescription ?? null,
      ogImage: input.ogImage ?? null,
      robotsIndex: input.robotsIndex,
      robotsFollow: input.robotsFollow,
      customCss: sanitizeCustomCss(input.customCss),
      sections: input.sections.map((section, idx) => ({
        blockType: section.type,
        title: section.title ?? null,
        isEnabled: section.isEnabled,
        displayOrder: idx,
        config: sanitizeSectionConfig(section.type, section.config) as Prisma.InputJsonValue,
      })),
    });

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_PAGE_CREATED',
      entityType: 'Page',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { slug: created.slug, status: created.status },
    });

    return mapPageDetail(created);
  }

  async updatePage(
    actorUserId: string,
    id: string,
    input: Partial<{
      title: string;
      slug: string;
      status: PublishStatus;
      scheduledAt: string | null;
      seoTitle: string | null;
      metaDescription: string | null;
      metaKeywords: string | null;
      canonicalUrl: string | null;
      ogTitle: string | null;
      ogDescription: string | null;
      ogImage: string | null;
      robotsIndex: boolean;
      robotsFollow: boolean;
      customCss: string | null;
      sections: PageSectionBlock[];
    }>,
    meta: RequestMeta,
  ): Promise<AdminPageDetail> {
    const existing = await cmsPageRepository.findById(id);
    if (!existing) {
      throw new AppError('Page not found.', 404, 'PAGE_NOT_FOUND');
    }

    if (input.slug && input.slug !== existing.slug) {
      const slugConflict = await cmsPageRepository.findBySlug(input.slug, id);
      if (slugConflict) {
        throw new AppError('Another page already uses this slug.', 409, 'SLUG_EXISTS');
      }
    }

    if (existing.isHomepage && input.status && input.status !== 'PUBLISHED') {
      throw new AppError(
        'Cannot unpublish the active homepage. Select another homepage first.',
        400,
        'HOMEPAGE_MUST_BE_PUBLISHED',
      );
    }

    const updated = await cmsPageRepository.updatePage(id, {
      title: input.title,
      slug: input.slug,
      status: input.status,
      publishedAt:
        input.status === 'PUBLISHED' && !existing.publishedAt ? new Date() : undefined,
      scheduledAt:
        input.scheduledAt !== undefined
          ? input.scheduledAt
            ? new Date(input.scheduledAt)
            : null
          : undefined,
      seoTitle: input.seoTitle,
      metaDescription: input.metaDescription,
      metaKeywords: input.metaKeywords,
      canonicalUrl: input.canonicalUrl,
      ogTitle: input.ogTitle,
      ogDescription: input.ogDescription,
      ogImage: input.ogImage,
      robotsIndex: input.robotsIndex,
      robotsFollow: input.robotsFollow,
      customCss:
        input.customCss !== undefined ? sanitizeCustomCss(input.customCss) : undefined,
      sections:
        input.sections !== undefined
          ? input.sections.map((section, idx) => ({
              blockType: section.type,
              title: section.title ?? null,
              isEnabled: section.isEnabled,
              displayOrder: idx,
              config: sanitizeSectionConfig(
                section.type,
                section.config,
              ) as Prisma.InputJsonValue,
            }))
          : undefined,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_PAGE_UPDATED',
      entityType: 'Page',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapPageDetail(updated);
  }

  async duplicatePage(
    actorUserId: string,
    id: string,
    meta: RequestMeta,
  ): Promise<AdminPageDetail> {
    const existing = await cmsPageRepository.findById(id);
    if (!existing) {
      throw new AppError('Page not found.', 404, 'PAGE_NOT_FOUND');
    }

    let candidateSlug = `${existing.slug}-copy`;
    let suffix = 2;
    while (await cmsPageRepository.findBySlug(candidateSlug)) {
      candidateSlug = `${existing.slug}-copy-${suffix}`;
      suffix += 1;
    }

    const duplicated = await cmsPageRepository.createPage({
      title: `${existing.title} (Copy)`,
      slug: candidateSlug,
      status: 'DRAFT',
      publishedAt: null,
      scheduledAt: null,
      seoTitle: existing.seoTitle,
      metaDescription: existing.metaDescription,
      metaKeywords: existing.metaKeywords,
      canonicalUrl: null,
      ogTitle: existing.ogTitle,
      ogDescription: existing.ogDescription,
      ogImage: existing.ogImage,
      robotsIndex: existing.robotsIndex,
      robotsFollow: existing.robotsFollow,
      customCss: existing.customCss,
      sections: existing.sections.map((s) => ({
        blockType: s.blockType,
        title: s.title,
        isEnabled: s.isEnabled,
        displayOrder: s.displayOrder,
        config: s.config as Prisma.InputJsonValue,
      })),
    });

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_PAGE_DUPLICATED',
      entityType: 'Page',
      entityId: duplicated.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { sourcePageId: id },
    });

    return mapPageDetail(duplicated);
  }

  async setHomepage(
    actorUserId: string,
    id: string,
    meta: RequestMeta,
  ): Promise<AdminPageDetail> {
    const existing = await cmsPageRepository.findById(id);
    if (!existing) {
      throw new AppError('Page not found.', 404, 'PAGE_NOT_FOUND');
    }

    const updated = await cmsPageRepository.setHomepage(id);

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_HOMEPAGE_CHANGED',
      entityType: 'Page',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { slug: updated.slug },
    });

    return mapPageDetail(updated);
  }

  async deletePage(actorUserId: string, id: string, meta: RequestMeta): Promise<void> {
    const existing = await cmsPageRepository.findById(id);
    if (!existing) {
      throw new AppError('Page not found.', 404, 'PAGE_NOT_FOUND');
    }

    if (existing.isHomepage) {
      throw new AppError(
        'Cannot delete the active homepage. Select another homepage first.',
        400,
        'CANNOT_DELETE_HOMEPAGE',
      );
    }

    await cmsPageRepository.softDelete(id);

    await auditService.log({
      userId: actorUserId,
      action: 'CMS_PAGE_DELETED',
      entityType: 'Page',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export const cmsPageService = new CmsPageService();
