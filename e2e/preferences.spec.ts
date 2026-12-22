import { LANGUAGE_NAMES } from '../src/core/i18n/translations';
import { faviconSrc, PALETTES } from '../src/core/theme/logic/palettes';
import type { Attempt } from '../src/core/intervals/logic/stats';
import { STORAGE_KEY } from '../src/core/storage/storage';
import { test, expect } from './fixtures';
import { en, it as itDict } from './helpers';
import { home } from './pages/home';

declare global {
  interface Window {
    __themeAtBody?: { dark: boolean; palette: string | null };
  }
}

/** Records the theme of <html> when <body> is parsed: after theme-init.js, before the app's module runs. */
function recordThemeAtBody(): void {
  const observer = new MutationObserver(() => {
    if (!document.body) return;
    observer.disconnect();
    const root = document.documentElement;
    window.__themeAtBody = { dark: root.classList.contains('dark'), palette: root.getAttribute('data-palette') };
  });
  observer.observe(document, { childList: true, subtree: true });
}

test('themes: dark and every palette apply, persist, and are set before the first render', async ({ page, seed }) => {
  await seed({ settings: { theme: 'light' } });
  await page.addInitScript(recordThemeAtBody);
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/\bdark\b/);

  await home(page).headerButton(en['app.settings']).click();
  const sheet = page.getByRole('dialog', { name: en['settings.title'] });
  await sheet.getByRole('radio', { name: en['theme.dark'], exact: true }).locator('..').click();
  await expect(html).toHaveClass(/\bdark\b/);
  for (const palette of PALETTES) {
    await sheet.getByRole('radio', { name: en[`palette.${palette}`], exact: true }).locator('..').click();
    await expect(html).toHaveAttribute('data-palette', palette);
  }
  const last = PALETTES[PALETTES.length - 1];

  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(html).toHaveAttribute('data-palette', last ?? '');
  expect(await page.evaluate(() => window.__themeAtBody)).toEqual({ dark: true, palette: last });
});

test('themes: the favicon and the browser chrome colour follow the palette and the theme', async ({ page, seed }) => {
  await seed({ settings: { theme: 'light', palette: 'sky' } });
  await page.goto('/');
  const icon = page.locator('link[rel="icon"][type="image/svg+xml"]');
  const themeColor = () => page.locator('meta[name="theme-color"]').getAttribute('content');
  const background = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  await expect(icon).toHaveAttribute('href', faviconSrc('sky'));
  const lightSky = await background();
  expect(await themeColor()).toBe(lightSky);

  await home(page).headerButton(en['app.settings']).click();
  const sheet = page.getByRole('dialog', { name: en['settings.title'] });
  await sheet.getByRole('radio', { name: en['palette.lime'], exact: true }).locator('..').click();
  await expect(icon).toHaveAttribute('href', faviconSrc('lime'));
  await expect.poll(themeColor).not.toBe(lightSky);
  expect(await themeColor()).toBe(await background());

  const lightLime = await themeColor();
  await sheet.getByRole('radio', { name: en['theme.dark'], exact: true }).locator('..').click();
  await expect.poll(themeColor).not.toBe(lightLime);
  expect(await themeColor()).toBe(await background());
});

test('themes: Auto follows the device colour scheme, also after picking light', async ({ page, seed }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await seed({ settings: { theme: 'system' } });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/\bdark\b/);
  await home(page).headerButton(en['app.settings']).click();
  const sheet = page.getByRole('dialog', { name: en['settings.title'] });
  await expect(sheet.getByRole('radiogroup', { name: en['themes.mode'] }).getByRole('radio', { name: en['theme.system'] })).toBeChecked();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).not.toHaveClass(/\bdark\b/);

  await sheet.getByRole('radio', { name: en['theme.dark'], exact: true }).locator('..').click();
  await expect(html).toHaveClass(/\bdark\b/);
  await sheet.getByRole('radiogroup', { name: en['themes.mode'] }).getByRole('radio', { name: en['theme.system'] }).locator('..').click();
  await expect(sheet.getByRole('radiogroup', { name: en['themes.mode'] }).getByRole('radio', { name: en['theme.system'] })).toBeChecked();
  await expect(html).not.toHaveClass(/\bdark\b/);

  // theme-init.js applies Auto before the first render too.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(recordThemeAtBody);
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  expect(await page.evaluate(() => window.__themeAtBody?.dark)).toBe(true);
});

test('settings: switching to Italian changes the UI and persists', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await home(page).headerButton(en['app.settings']).click();
  const italian = page.getByRole('dialog', { name: en['settings.title'] }).getByText(LANGUAGE_NAMES.it, { exact: true });
  // Each language is shown with its own name, marked with its language.
  await expect(italian).toHaveAttribute('lang', 'it');
  await italian.click();
  await expect(page.getByRole('dialog', { name: itDict['settings.title'] })).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(page.getByRole('tab', { name: itDict['pager.train'] })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('tab', { name: itDict['pager.train'] })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
});

test('statistics reset: cancel keeps the data, confirm clears it and leaves the settings', async ({ page, seed }) => {
  const now = new Date();
  const attempts: Attempt[] = [
    { practice: 'choose', intervalId: 'M3', correct: true, date: now },
    { practice: 'choose', intervalId: 'P5', correct: false, date: now },
  ];
  await seed({ settings: { practice: 'choose', palette: 'pink' }, stats: attempts });
  await page.goto('/');
  const settingsBefore = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

  await home(page).headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await expect(stats.getByRole('listitem')).toHaveCount(2);

  await stats.getByRole('button', { name: en['stats.reset'] }).click();
  const confirm = page.getByRole('dialog', { name: en['stats.resetConfirm'] });
  await confirm.getByRole('button', { name: en['stats.resetCancel'] }).click();
  await expect(confirm).toBeHidden();
  await expect(stats.getByRole('listitem')).toHaveCount(2);

  await stats.getByRole('button', { name: en['stats.reset'] }).click();
  await confirm.getByRole('button', { name: en['stats.resetAccept'] }).click();
  await expect(stats.getByRole('listitem')).toHaveCount(0);
  await expect(stats.getByText(en['stats.empty']).first()).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(settingsBefore);
});

test('privacy notice: opens over Settings; Escape and the backdrop close only the notice', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await home(page).headerButton(en['app.settings']).click();
  const settings = page.getByRole('dialog', { name: en['settings.title'] });
  const notice = page.getByRole('dialog', { name: en['privacy.title'] });

  await settings.getByRole('button', { name: en['privacy.open'] }).click();
  await expect(notice).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(notice).toBeHidden();
  await expect(settings).toBeVisible();

  await settings.getByRole('button', { name: en['privacy.open'] }).click();
  await expect(notice).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(notice).toBeHidden();
  await expect(settings).toBeVisible();
});
