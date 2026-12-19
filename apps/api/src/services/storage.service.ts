import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

export interface StorageProvider {
  saveFile(buffer: Buffer, originalName: string): Promise<{
    storageKey: string;
    fileName: string;
    publicUrl: string;
  }>;
  replaceFile(storageKey: string, buffer: Buffer): Promise<void>;
  deleteFile(storageKey: string): Promise<void>;
}

class LocalStorageProvider implements StorageProvider {
  private readonly rootDir: string;

  constructor(rootDirectory: string) {
    this.rootDir = path.resolve(rootDirectory);
  }

  private resolveSafePath(storageKey: string): string {
    const safeKey = storageKey.replace(/^\/+/, '').replace(/\.\./g, '');
    const fullPath = path.resolve(this.rootDir, safeKey);
    if (!fullPath.startsWith(this.rootDir)) {
      throw new Error('Invalid storage path');
    }
    return fullPath;
  }

  async saveFile(buffer: Buffer, originalName: string) {
    const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const datePrefix = new Date().toISOString().slice(0, 7);
    const fileName = `${crypto.randomUUID()}${ext}`;
    const storageKey = `${datePrefix}/${fileName}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    return {
      storageKey,
      fileName,
      publicUrl: `${env.API_URL}/uploads/${storageKey}`,
    };
  }

  async replaceFile(storageKey: string, buffer: Buffer): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.unlink(targetPath).catch(() => undefined);
  }
}

export const storageService: StorageProvider = new LocalStorageProvider(
  env.LOCAL_UPLOAD_DIRECTORY,
);
