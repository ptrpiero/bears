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
  const manifest = (await response.json()) as { name?: string; start_url?: string; icons?: unknown[] };
  expect(manifest.name).toBe(en['app.title']);
  expect(manifest.start_url).toBe('/');
  expect(manifest.icons?.length).toBeGreaterThan(0);
});
