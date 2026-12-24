import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { en, it, waitForAppFont } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';
import { home } from './pages/home';
import { LANGUAGE_NAMES } from '../src/core/i18n/translations';
import { VOICE_RANGES } from '../src/core/music/logic/voices';
import { HOLD_GOALS } from '../src/features/voice/logic/data';
import { BREATHE_MS } from '../src/features/voice/logic/flow';
import { holdNote } from '../src/features/voice/logic/notes';
import { midiToFrequency } from '../src/shared/audio/midi';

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

test('a Degrees round works offline: the cadence and the note play, the answer is judged', async ({ page, context, seed }) => {
  await seed();
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  await page.reload();
  await (await openDegrees(page)).start.click();
  const ex = degreesExercise(page);
  await expect(ex.playing(en['functional.cadence'])).toBeVisible();
  await ex.keys.first().click();
  await ex.answer();
  await expect(ex.next).toBeVisible();
});

test('Voice works offline from the first visit: the range question, the warm-up, and a note sung and judged', async ({ page, context, seed, voice }) => {
  await seed({ settings: { voices: ['T'], voiceSet: true } });
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await waitForAppFont(page);
  await home(page).tab(en['pager.voice']).click();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await home(page).voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await button(en['onboarding.next']).click();
  await expect(page.getByRole('status').getByText(en['voice.breathe'], { exact: true })).toBeVisible();
  await page.getByRole('button', { name: en['app.homeLabel'] }).click();

  await home(page).voice.getByRole('button', { name: new RegExp(`^${en['voice.hold.title']}`) }).click();
  await button(en['start.begin']).click();
  const card = page.getByRole('status').last();
  await expect(card).toHaveText(en['voice.turn'], { timeout: BREATHE_MS + 5000 });
  await voice.sing(midiToFrequency(holdNote(VOICE_RANGES.T)));
  await expect(card).toContainText(en['voice.hold.steady'], { timeout: HOLD_GOALS[0] * 1000 + 5000 });
});

test('opens a deferred sheet and changes to a language never selected before while offline', async ({ page, context, seed }) => {
  await seed({ settings: { language: 'en' } });
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await home(page).headerButton(en['app.settings']).click();
  const sheet = page.getByRole('dialog', { name: en['settings.title'] });
  await sheet.getByRole('combobox', { name: en['settings.language'] }).selectOption(LANGUAGE_NAMES.it);
  await expect(page.getByRole('dialog', { name: it['settings.title'] })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await page.reload();
  await expect(page.getByRole('tab', { name: it['pager.train'] })).toHaveAttribute('aria-selected', 'true');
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
    orientation?: string;
    theme_color?: string;
    background_color?: string;
  };
  expect(manifest.name).toBe(en['app.title']);
  expect(manifest.description).toBe(en['app.description']);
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
