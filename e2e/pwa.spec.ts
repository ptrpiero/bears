import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

test('works offline once the service worker is ready', async ({ page, context, seed }) => {
  await seed({ settings: { practice: 'choose' } });
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  await page.reload();
  await home(page).start();
  await expect(page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first()).toBeEnabled();
});

test('serves a valid manifest', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const response = await page.request.get(href ?? '');
  expect(response.ok()).toBe(true);
  const manifest = (await response.json()) as {
    name?: string;
    start_url?: string;
    icons?: unknown[];
    orientation?: string;
    theme_color?: string;
    background_color?: string;
  };
  expect(manifest.name).toBe(en['app.title']);
  expect(manifest.start_url).toBe('/');
  expect(manifest.icons?.length).toBeGreaterThan(0);
  // The installed app turns with the phone (WCAG 1.3.4): no orientation lock.
  expect(manifest.orientation ?? 'any').toBe('any');
  // Splash and browser bar in the colour of the (light, default) page: no jump at launch.
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  expect(manifest.theme_color).toBe(bg);
  expect(manifest.background_color).toBe(bg);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', bg);
});

test('hashed assets are cached for good, the service worker and the page are revalidated', async ({ page, seed }) => {
  await seed();
  const response = await page.goto('/');
  expect(response?.headers()['cache-control'] ?? '').not.toContain('immutable');
  expect(response?.headers()['content-security-policy']).toContain("img-src 'self';");
  const script = await page.locator('script[type="module"][src^="/assets/"]').getAttribute('src');
  expect(script).toBeTruthy();

  const asset = await page.request.get(script ?? '');
  expect(asset.ok()).toBe(true);
  expect(asset.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
  // The site-wide rule applies to assets too.
  expect(asset.headers()['content-security-policy']).toContain("default-src 'self'");

  const worker = await page.request.get('/sw.js');
  expect(worker.ok()).toBe(true);
  expect(worker.headers()['cache-control']).toBe('no-cache');
  expect(worker.headers()['content-security-policy']).toContain("default-src 'self'");
});
