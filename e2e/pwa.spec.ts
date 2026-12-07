import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

/** Whether the self-hosted display font (Nunito) has been downloaded and is in use on the page. */
function displayFontLoaded(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Nunito' && f.status === 'loaded');
  });
}

test('works offline once the service worker is ready, display font included', async ({ page, context, seed }) => {
  await seed({ settings: { practice: 'choose' } });
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  // Chromium on Linux has no system rounded face, so the wordmark and Start use the self-hosted Nunito.
  await expect.poll(() => displayFontLoaded(page)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(home(page).startButton).toBeVisible();
  await expect.poll(() => displayFontLoaded(page)).toBe(true);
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
    description?: string;
    start_url?: string;
    icons?: unknown[];
  };
  expect(manifest.name).toBe(en['app.title']);
  expect(manifest.description).toBe(en['app.description']);
  expect(manifest.start_url).toBe('/');
  expect(manifest.icons?.length).toBeGreaterThan(0);
});
