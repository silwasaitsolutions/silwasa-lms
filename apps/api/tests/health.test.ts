import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { healthRepository } from '../src/repositories/health.repository.js';
import { siteConfigRepository } from '../src/repositories/siteConfig.repository.js';

describe('API v1 Foundation Routes', () => {
  it('GET /api/v1/health returns 200 when database is connected', async () => {
    const spy = vi
      .spyOn(healthRepository, 'pingDatabase')
      .mockResolvedValueOnce({ connected: true, latencyMs: 3 });

    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.connected).toBe(true);
    expect(res.headers['x-request-id']).toBeTruthy();

    spy.mockRestore();
  });

  it('GET /api/v1/health returns 503 when database is unavailable', async () => {
    const spy = vi
      .spyOn(healthRepository, 'pingDatabase')
      .mockResolvedValueOnce({ connected: false });

    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('degraded');

    spy.mockRestore();
  });

  it('GET /api/v1/public/site-config returns database-driven site config and menus', async () => {
    const settingsSpy = vi.spyOn(siteConfigRepository, 'getPublicSettings').mockResolvedValueOnce([
      {
        id: 'set-1',
        key: 'general.siteName',
        group: 'general',
        value: 'Test Academy',
        isPublic: true,
        updatedAt: new Date(),
      },
    ]);
    const menusSpy = vi.spyOn(siteConfigRepository, 'getActiveMenus').mockResolvedValueOnce([]);
    const pageSpy = vi
      .spyOn(siteConfigRepository, 'getPublishedHomepage')
      .mockResolvedValueOnce(null);

    const app = createApp();
    const res = await request(app).get('/api/v1/public/site-config');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.general.siteName).toBe('Test Academy');

    settingsSpy.mockRestore();
    menusSpy.mockRestore();
    pageSpy.mockRestore();
  });

  it('returns structured 404 JSON envelope for unknown routes', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
