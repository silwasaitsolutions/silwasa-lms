import type { Prisma, PublishStatus } from '@prisma/client';
import { prisma } from '../config/database.js';

export class CmsPageRepository {
  async listPages(params: {
    page: number;
    limit: number;
    search?: string;
    status?: PublishStatus;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.PageWhereInput = {
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.search
        ? {
            OR: [
              { title: { contains: params.search } },
              { slug: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.page.findMany({
        where,
        include: {
          _count: { select: { sections: true } },
        },
        orderBy: [{ isHomepage: 'desc' }, { updatedAt: params.sortOrder }],
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.page.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string) {
    return prisma.page.findFirst({
      where: { id, deletedAt: null },
      include: {
        sections: { orderBy: { displayOrder: 'asc' } },
      },
    });
  }

  async findBySlug(slug: string, excludeId?: string) {
    return prisma.page.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async findPublishedBySlug(slug: string) {
    const now = new Date();
    return prisma.page.findFirst({
      where: {
        slug,
        deletedAt: null,
        OR: [
          { status: 'PUBLISHED' },
          { status: 'SCHEDULED', scheduledAt: { lte: now } },
        ],
      },
      include: {
        sections: {
          where: { isEnabled: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
  }

  async listPublishedSitemapPages() {
    const now = new Date();
    return prisma.page.findMany({
      where: {
        deletedAt: null,
        robotsIndex: true,
        OR: [
          { status: 'PUBLISHED' },
          { status: 'SCHEDULED', scheduledAt: { lte: now } },
        ],
      },
      select: {
        slug: true,
        isHomepage: true,
        updatedAt: true,
      },
    });
  }

  async createPage(input: {
    title: string;
    slug: string;
    status: PublishStatus;
    publishedAt: Date | null;
    scheduledAt: Date | null;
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
    sections: Array<{
      blockType: string;
      title: string | null;
      isEnabled: boolean;
      displayOrder: number;
      config: Prisma.InputJsonValue;
    }>;
  }) {
    return prisma.page.create({
      data: {
        title: input.title,
        slug: input.slug,
        status: input.status,
        publishedAt: input.publishedAt,
        scheduledAt: input.scheduledAt,
        seoTitle: input.seoTitle,
        metaDescription: input.metaDescription,
        metaKeywords: input.metaKeywords,
        canonicalUrl: input.canonicalUrl,
        ogTitle: input.ogTitle,
        ogDescription: input.ogDescription,
        ogImage: input.ogImage,
        robotsIndex: input.robotsIndex,
        robotsFollow: input.robotsFollow,
        customCss: input.customCss,
        sections: {
          create: input.sections,
        },
      },
      include: {
        sections: { orderBy: { displayOrder: 'asc' } },
      },
    });
  }

  async updatePage(
    id: string,
    input: {
      title?: string;
      slug?: string;
      status?: PublishStatus;
      publishedAt?: Date | null;
      scheduledAt?: Date | null;
      seoTitle?: string | null;
      metaDescription?: string | null;
      metaKeywords?: string | null;
      canonicalUrl?: string | null;
      ogTitle?: string | null;
      ogDescription?: string | null;
      ogImage?: string | null;
      robotsIndex?: boolean;
      robotsFollow?: boolean;
      customCss?: string | null;
      sections?: Array<{
        blockType: string;
        title: string | null;
        isEnabled: boolean;
        displayOrder: number;
        config: Prisma.InputJsonValue;
      }>;
    },
  ) {
    return prisma.$transaction(async (tx) => {
      if (input.sections !== undefined) {
        await tx.pageSection.deleteMany({ where: { pageId: id } });
        if (input.sections.length > 0) {
          await tx.pageSection.createMany({
            data: input.sections.map((s) => ({ ...s, pageId: id })),
          });
        }
      }

      return tx.page.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
          ...(input.scheduledAt !== undefined ? { scheduledAt: input.scheduledAt } : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.metaDescription !== undefined
            ? { metaDescription: input.metaDescription }
            : {}),
          ...(input.metaKeywords !== undefined ? { metaKeywords: input.metaKeywords } : {}),
          ...(input.canonicalUrl !== undefined ? { canonicalUrl: input.canonicalUrl } : {}),
          ...(input.ogTitle !== undefined ? { ogTitle: input.ogTitle } : {}),
          ...(input.ogDescription !== undefined ? { ogDescription: input.ogDescription } : {}),
          ...(input.ogImage !== undefined ? { ogImage: input.ogImage } : {}),
          ...(input.robotsIndex !== undefined ? { robotsIndex: input.robotsIndex } : {}),
          ...(input.robotsFollow !== undefined ? { robotsFollow: input.robotsFollow } : {}),
          ...(input.customCss !== undefined ? { customCss: input.customCss } : {}),
        },
        include: {
          sections: { orderBy: { displayOrder: 'asc' } },
        },
      });
    });
  }

  async setHomepage(id: string) {
    return prisma.$transaction(async (tx) => {
      await tx.page.updateMany({
        where: { isHomepage: true },
        data: { isHomepage: false },
      });

      const current = await tx.page.findUniqueOrThrow({ where: { id } });
      return tx.page.update({
        where: { id },
        data: {
          isHomepage: true,
          status: 'PUBLISHED',
          publishedAt: current.publishedAt ?? new Date(),
        },
        include: {
          sections: { orderBy: { displayOrder: 'asc' } },
        },
      });
    });
  }

  async softDelete(id: string): Promise<void> {
    await prisma.page.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
  }
}

export const cmsPageRepository = new CmsPageRepository();
