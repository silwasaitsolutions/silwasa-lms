import type { MediaType, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

export class MediaRepository {
  async listMedia(params: {
    page: number;
    limit: number;
    search?: string;
    mediaType?: MediaType;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.MediaWhereInput = {
      deletedAt: null,
      ...(params.mediaType ? { mediaType: params.mediaType } : {}),
      ...(params.search
        ? {
            OR: [
              { originalName: { contains: params.search } },
              { altText: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.media.findMany({
        where,
        orderBy: { createdAt: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.media.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string) {
    return prisma.media.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async createMedia(input: {
    fileName: string;
    originalName: string;
    mimeType: string;
    mediaType: MediaType;
    sizeBytes: number;
    storageKey: string;
    publicUrl: string;
    altText: string | null;
    uploadedById: string;
  }) {
    return prisma.media.create({ data: input });
  }

  async updateMedia(
    id: string,
    input: {
      originalName?: string;
      altText?: string | null;
      sizeBytes?: number;
      mimeType?: string;
    },
  ) {
    return prisma.media.update({
      where: { id },
      data: input,
    });
  }

  async softDelete(id: string): Promise<void> {
    await prisma.media.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}

export const mediaRepository = new MediaRepository();
