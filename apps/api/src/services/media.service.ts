import path from 'node:path';
import type { MediaItemSummary, PaginationMeta } from '@lms/shared';
import type { MediaType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { mediaRepository } from '../repositories/media.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';
import { storageService } from './storage.service.js';

const ALLOWED_MIME_MAP: Record<string, { mediaType: MediaType; maxBytes: number; exts: string[] }> = {
  'image/jpeg': { mediaType: 'IMAGE', maxBytes: 5 * 1024 * 1024, exts: ['.jpg', '.jpeg'] },
  'image/png': { mediaType: 'IMAGE', maxBytes: 5 * 1024 * 1024, exts: ['.png'] },
  'image/webp': { mediaType: 'IMAGE', maxBytes: 5 * 1024 * 1024, exts: ['.webp'] },
  'image/gif': { mediaType: 'IMAGE', maxBytes: 5 * 1024 * 1024, exts: ['.gif'] },
  'application/pdf': { mediaType: 'PDF', maxBytes: 15 * 1024 * 1024, exts: ['.pdf'] },
  'video/mp4': { mediaType: 'VIDEO', maxBytes: 100 * 1024 * 1024, exts: ['.mp4'] },
  'video/webm': { mediaType: 'VIDEO', maxBytes: 100 * 1024 * 1024, exts: ['.webm'] },
};

function validateUploadedFile(file: Express.Multer.File): MediaType {
  const rule = ALLOWED_MIME_MAP[file.mimetype];
  if (!rule) {
    throw new AppError(`Unsupported file type: ${file.mimetype}`, 400, 'UNSUPPORTED_MEDIA_TYPE');
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (!rule.exts.includes(ext)) {
    throw new AppError(
      `File extension ${ext || '(none)'} does not match MIME type ${file.mimetype}`,
      400,
      'INVALID_FILE_EXTENSION',
    );
  }
  if (file.size > rule.maxBytes) {
    throw new AppError(
      `File exceeds maximum allowed size (${Math.round(rule.maxBytes / (1024 * 1024))} MB).`,
      400,
      'FILE_TOO_LARGE',
    );
  }
  return rule.mediaType;
}

function mapMedia(
  item: NonNullable<Awaited<ReturnType<typeof mediaRepository.findById>>>,
): MediaItemSummary {
  return {
    id: item.id,
    fileName: item.fileName,
    originalName: item.originalName,
    mimeType: item.mimeType,
    mediaType: item.mediaType,
    sizeBytes: item.sizeBytes,
    publicUrl: item.publicUrl,
    altText: item.altText,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export class MediaService {
  async listMedia(query: {
    page: number;
    limit: number;
    search?: string;
    mediaType?: MediaType;
    sortOrder: 'asc' | 'desc';
  }): Promise<{ items: MediaItemSummary[]; meta: PaginationMeta }> {
    const { items, total } = await mediaRepository.listMedia(query);
    return {
      items: items.map(mapMedia),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async uploadFile(
    actorUserId: string,
    file: Express.Multer.File | undefined,
    altText: string | undefined,
    meta: RequestMeta,
  ): Promise<MediaItemSummary> {
    if (!file) {
      throw new AppError('No file uploaded.', 400, 'FILE_REQUIRED');
    }

    const mediaType = validateUploadedFile(file);
    const saved = await storageService.saveFile(file.buffer, file.originalname);

    const created = await mediaRepository.createMedia({
      fileName: saved.fileName,
      originalName: file.originalname,
      mimeType: file.mimetype,
      mediaType,
      sizeBytes: file.size,
      storageKey: saved.storageKey,
      publicUrl: saved.publicUrl,
      altText: altText?.trim() || null,
      uploadedById: actorUserId,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'MEDIA_UPLOADED',
      entityType: 'Media',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { mediaType, sizeBytes: file.size },
    });

    return mapMedia(created);
  }

  async registerExternalVideo(
    actorUserId: string,
    input: { title: string; url: string; altText?: string },
    meta: RequestMeta,
  ): Promise<MediaItemSummary> {
    const created = await mediaRepository.createMedia({
      fileName: input.title,
      originalName: input.title,
      mimeType: 'video/external-link',
      mediaType: 'VIDEO',
      sizeBytes: 0,
      storageKey: `external:${input.url}`,
      publicUrl: input.url,
      altText: input.altText?.trim() || null,
      uploadedById: actorUserId,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'MEDIA_EXTERNAL_VIDEO_ADDED',
      entityType: 'Media',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapMedia(created);
  }

  async updateMedia(
    actorUserId: string,
    id: string,
    input: { originalName?: string; altText?: string | null },
    meta: RequestMeta,
  ): Promise<MediaItemSummary> {
    const existing = await mediaRepository.findById(id);
    if (!existing) {
      throw new AppError('Media file not found.', 404, 'MEDIA_NOT_FOUND');
    }

    const updated = await mediaRepository.updateMedia(id, input);

    await auditService.log({
      userId: actorUserId,
      action: 'MEDIA_UPDATED',
      entityType: 'Media',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapMedia(updated);
  }

  async replaceFile(
    actorUserId: string,
    id: string,
    file: Express.Multer.File | undefined,
    meta: RequestMeta,
  ): Promise<MediaItemSummary> {
    if (!file) {
      throw new AppError('Replacement file is required.', 400, 'FILE_REQUIRED');
    }

    const existing = await mediaRepository.findById(id);
    if (!existing) {
      throw new AppError('Media file not found.', 404, 'MEDIA_NOT_FOUND');
    }
    if (existing.storageKey.startsWith('external:')) {
      throw new AppError('External video links cannot be replaced with binary uploads.', 400, 'INVALID_OPERATION');
    }

    validateUploadedFile(file);
    await storageService.replaceFile(existing.storageKey, file.buffer);

    const updated = await mediaRepository.updateMedia(id, {
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'MEDIA_REPLACED',
      entityType: 'Media',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapMedia(updated);
  }

  async deleteMedia(actorUserId: string, id: string, meta: RequestMeta): Promise<void> {
    const existing = await mediaRepository.findById(id);
    if (!existing) {
      throw new AppError('Media file not found.', 404, 'MEDIA_NOT_FOUND');
    }

    if (!existing.storageKey.startsWith('external:')) {
      await storageService.deleteFile(existing.storageKey);
    }
    await mediaRepository.softDelete(id);

    await auditService.log({
      userId: actorUserId,
      action: 'MEDIA_DELETED',
      entityType: 'Media',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export const mediaService = new MediaService();
