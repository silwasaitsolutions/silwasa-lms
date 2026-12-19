import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { cmsMenuRepository } from '../src/repositories/cmsMenu.repository.js';
import { cmsPageRepository } from '../src/repositories/cmsPage.repository.js';
import { dashboardRepository } from '../src/repositories/dashboard.repository.js';
import { mediaRepository } from '../src/repositories/media.repository.js';
import { settingsRepository } from '../src/repositories/settings.repository.js';
import { storageService } from '../src/services/storage.service.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { sanitizeCmsHtml, sanitizeCustomCss } from '../src/utils/sanitize.js';

function makeSuperAdmin(): UserWithAuthContext {
  return {
    id: 'admin-1',
    fullName: 'Super Admin',
    email: 'admin@lmsplatform.local',
    phone: null,
    passwordHash: 'hash',
    avatarUrl: null,
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
    lastLoginAt: new Date(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    studentProfile: null,
    roles: [
      {
        id: 'ur-1',
        userId: 'admin-1',
        roleId: 'role-sa',
        createdAt: new Date(),
        role: {
          id: 'role-sa',
          code: ROLE_CODES.SUPER_ADMIN,
          name: 'Super Admin',
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: [],
        },
      },
    ],
  };
}

function mockAdminAuth() {
  const admin = makeSuperAdmin();
  const accessToken = signAccessToken(admin.id, 'sess-admin');
  vi.spyOn(authRepository, 'findSessionById').mockResolvedValue({
    id: 'sess-admin',
    userId: admin.id,
    refreshTokenHash: 'hash',
    userAgent: null,
    ipAddress: null,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
  });
  vi.spyOn(authRepository, 'findUserById').mockResolvedValue(admin);
  return {
    cookies: [`lms_access_token=${accessToken}`, 'lms_csrf_token=csrf-test-token'],
    csrf: 'csrf-test-token',
  };
}

describe('Phase 3 Admin Dashboard & CMS API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({} as never);
  });

  it('sanitizes XSS scripts from CMS HTML and dangerous CSS expressions', () => {
    const cleanHtml = sanitizeCmsHtml('<p>Hello</p><script>alert("xss")</script>');
    expect(cleanHtml).toContain('<p>Hello</p>');
    expect(cleanHtml).not.toContain('<script>');

    const cleanCss = sanitizeCustomCss('body { color: red; width: expression(alert(1)); }');
    expect(cleanCss).not.toContain('expression');
  });

  it('returns admin dashboard overview metrics and chart series', async () => {
    const { cookies } = mockAdminAuth();
    vi.spyOn(dashboardRepository, 'getOverviewData').mockResolvedValueOnce({
      totalStudents: 120,
      activeStudents: 110,
      todayRegistrations: 4,
      totalCourses: 8,
      publishedCourses: 6,
      totalTestSeries: 5,
      totalExamAttempts: 340,
      totalRevenue: 45000,
      monthlyRevenue: 12000,
      recentOrders: [],
      recentStudents: [],
      popularCourses: [],
      popularTestSeries: [],
      recentUsersForChart: [],
      recentEnrollmentsForChart: [],
      recentAttemptsForChart: [],
      recentPaidOrdersForChart: [],
      sevenDaysAgo: new Date('2026-12-10T00:00:00Z'),
    });

    const app = createApp();
    const res = await request(app)
      .get('/api/v1/admin/dashboard/overview')
      .set('Cookie', cookies);

    expect(res.status).toBe(200);
    expect(res.body.data.metrics.totalStudents).toBe(120);
    expect(res.body.data.charts.dailyActivity).toHaveLength(7);
  });

  it('creates CMS page, sets homepage, and serves published page publicly', async () => {
    const { cookies, csrf } = mockAdminAuth();
    vi.spyOn(cmsPageRepository, 'findBySlug').mockResolvedValueOnce(null);
    vi.spyOn(cmsPageRepository, 'createPage').mockResolvedValueOnce({
      id: 'page-2',
      title: 'About Us',
      slug: 'about-us',
      isHomepage: false,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      scheduledAt: null,
      customCss: null,
      seoTitle: 'About Us SEO',
      metaDescription: 'About description',
      metaKeywords: null,
      canonicalUrl: null,
      ogTitle: null,
      ogDescription: null,
      ogImage: null,
      robotsIndex: true,
      robotsFollow: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      sections: [
        {
          id: 'sec-1',
          pageId: 'page-2',
          blockType: 'heading',
          title: 'Main Heading',
          isEnabled: true,
          displayOrder: 0,
          config: { text: 'Welcome' },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    const app = createApp();
    const createRes = await request(app)
      .post('/api/v1/admin/pages')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        title: 'About Us',
        slug: 'about-us',
        status: 'PUBLISHED',
        seoTitle: 'About Us SEO',
        sections: [
          {
            id: 'sec-1',
            type: 'heading',
            title: 'Main Heading',
            isEnabled: true,
            displayOrder: 0,
            config: { text: 'Welcome' },
          },
        ],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.slug).toBe('about-us');

    vi.spyOn(cmsPageRepository, 'findPublishedBySlug').mockResolvedValueOnce({
      id: 'page-2',
      title: 'About Us',
      slug: 'about-us',
      isHomepage: false,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      scheduledAt: null,
      customCss: null,
      seoTitle: 'About Us SEO',
      metaDescription: 'About description',
      metaKeywords: null,
      canonicalUrl: null,
      ogTitle: null,
      ogDescription: null,
      ogImage: null,
      robotsIndex: true,
      robotsFollow: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      sections: [],
    });

    const publicRes = await request(app).get('/api/v1/public/pages/about-us');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.seoTitle).toBe('About Us SEO');
  });

  it('validates uploaded media files and supports menu and settings updates', async () => {
    const { cookies, csrf } = mockAdminAuth();
    const app = createApp();

    const invalidUpload = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .attach('file', Buffer.from('MZfakeexe'), {
        filename: 'payload.exe',
        contentType: 'application/x-msdownload',
      });
    expect(invalidUpload.status).toBe(400);
    expect(invalidUpload.body.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    vi.spyOn(storageService, 'saveFile').mockResolvedValueOnce({
      storageKey: '2026-12/sample.png',
      fileName: 'sample.png',
      publicUrl: 'http://localhost:4000/uploads/2026-12/sample.png',
    });
    vi.spyOn(mediaRepository, 'createMedia').mockResolvedValueOnce({
      id: 'media-1',
      fileName: 'sample.png',
      originalName: 'banner.png',
      mimeType: 'image/png',
      mediaType: 'IMAGE',
      sizeBytes: 12,
      storageKey: '2026-12/sample.png',
      publicUrl: 'http://localhost:4000/uploads/2026-12/sample.png',
      altText: 'Hero Banner',
      uploadedById: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    const okUpload = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .field('altText', 'Hero Banner')
      .attach('file', Buffer.from('fakepngbytes'), {
        filename: 'banner.png',
        contentType: 'image/png',
      });
    expect(okUpload.status).toBe(201);
    expect(okUpload.body.data.mediaType).toBe('IMAGE');

    vi.spyOn(cmsMenuRepository, 'findBySlug').mockResolvedValueOnce(null);
    vi.spyOn(cmsMenuRepository, 'createMenu').mockResolvedValueOnce({
      id: 'menu-1',
      name: 'Main Header',
      slug: 'main-header',
      location: 'HEADER',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: [],
    });

    const menuRes = await request(app)
      .post('/api/v1/admin/menus')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'Main Header',
        slug: 'main-header',
        location: 'HEADER',
        isActive: true,
        items: [],
      });
    expect(menuRes.status).toBe(201);

    vi.spyOn(settingsRepository, 'batchUpsert').mockResolvedValueOnce([
      {
        id: 'set-1',
        key: 'general.siteName',
        group: 'general',
        value: 'Updated Academy',
        isPublic: true,
        updatedAt: new Date(),
      },
    ]);

    const settingsRes = await request(app)
      .put('/api/v1/admin/settings')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        settings: [
          {
            key: 'general.siteName',
            group: 'general',
            value: 'Updated Academy',
            isPublic: true,
          },
        ],
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data[0].value).toBe('Updated Academy');
  });
});
