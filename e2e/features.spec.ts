import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { home } from './pages/home';
import { FEATURES_KEY } from '../src/storage';

const stored = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as { degrees?: boolean | null } | null, FEATURES_KEY);

test('?degrees=on is saved, removed from the address and survives a reload', async ({ page, seed }) => {
  await seed();
  await page.goto('/?degrees=on&keep=1#top');
  await expect(home(page).startButton).toBeVisible();
  await expect.poll(() => stored(page)).toMatchObject({ degrees: true });
  await expect.poll(() => new URL(page.url()).search).toBe('?keep=1');
  expect(new URL(page.url()).hash).toBe('#top');

  await page.reload();
  await expect(home(page).startButton).toBeVisible();
  expect(await stored(page)).toMatchObject({ degrees: true });
});

test('?degrees=off turns it off', async ({ page, seed }) => {
  await seed({ features: { degrees: true } });
  await page.goto('/?degrees=off');
  await expect(home(page).startButton).toBeVisible();
  await expect.poll(() => stored(page)).toMatchObject({ degrees: false });
  expect(new URL(page.url()).search).toBe('');
});

test('without the parameter nothing is stored and the address is untouched', async ({ page, seed }) => {
  await seed();
  await page.goto('/?ref=a/b&q=a%20b');
  await expect(home(page).startButton).toBeVisible();
  expect(await stored(page)).toBeNull();
  expect(new URL(page.url()).search).toBe('?ref=a/b&q=a%20b');
});

test('the service worker serves /?degrees=on offline', async ({ page, context, seed }) => {
  await seed();
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.goto('/?degrees=on');
  await expect(home(page).startButton).toBeVisible();
  await expect.poll(() => stored(page)).toMatchObject({ degrees: true });
  await expect.poll(() => new URL(page.url()).search).toBe('');
});
