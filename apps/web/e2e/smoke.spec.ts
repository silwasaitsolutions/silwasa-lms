import { expect, test } from '@playwright/test';

test.describe('Phase 10 Live Smoke, Security Headers, SEO & Responsive Verification', () => {
  test('robots.txt protects admin, student, and checkout routes', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('Disallow: /admin');
    expect(body).toContain('Disallow: /student');
    expect(body).toContain('Disallow: /checkout');
  });

  test('security headers are applied on Next.js responses', async ({ request }) => {
    const res = await request.get('/login');
    expect(res.status()).toBe(200);
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
    expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });

  test('unauthenticated users are redirected away from student & admin protected routes with noindex', async ({
    page,
    request,
  }) => {
    const sHtml = await (await request.get('/student/dashboard')).text();
    expect(sHtml).toContain('noindex');
    const aHtml = await (await request.get('/admin')).text();
    expect(aHtml).toContain('noindex');

    await page.goto('/student/dashboard');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('public catalog, auth, and certificate verify pages render cleanly across mobile, tablet, and desktop', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/login');
      await expect(page.getByRole('button', { name: /Sign In/i })).toBeVisible();

      await page.goto('/register');
      await expect(page.getByLabel(/Full Name/i)).toBeVisible();

      await page.goto('/certificates/verify');
      await expect(page.getByRole('heading', { name: /Certificate Verification/i })).toBeVisible();
    }

    expect(errors).toEqual([]);
  });
});
