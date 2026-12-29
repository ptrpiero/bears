import type { Locator } from '@playwright/test';
import { SESSION_LENGTHS } from '../src/core/settings/logic/settings';
import { SETUP_STEPS } from '../src/features/onboarding/app/onboardingFlow';
import { test, expect } from './fixtures';
import { en, t } from './helpers';
import { home } from './pages/home';

const border = (option: Locator) => option.evaluate((el) => {
  const { borderTopWidth, borderTopStyle } = getComputedStyle(el);
  return borderTopStyle === 'none' ? 0 : parseFloat(borderTopWidth);
});

test('forced colours show which option is chosen and how far the session is', async ({ page, seed }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await seed({ settings: { sessionLength: 10, autoPlay: false } });
  await page.goto('/');
  const lengths = home(page).training.getByRole('radiogroup', { name: en['start.length'], exact: true });
  const others = SESSION_LENGTHS.filter((length) => length !== 10);
  expect(await border(lengths.getByRole('radio', { name: t('start.length.questions', { n: 10 }), exact: true }).locator('..'))).toBeGreaterThan(0);
  for (const length of others) {
    const name = length === 'endless' ? en['start.length.endless'] : t('start.length.questions', { n: length });
    expect(await border(lengths.getByRole('radio', { name, exact: true }).locator('..'))).toBe(0);
  }
  await home(page).start();
  const marks = page.getByRole('img', { name: t('placement.ear.progress', { n: 1, total: 10 }) });
  await expect(marks).toBeVisible();
  const [first, second] = await marks.evaluate((el) => [...el.children].slice(0, 2).map((mark) => getComputedStyle(mark).backgroundColor));
  expect(first).not.toBe(second);
});

test('forced colours show how far the setup is and which voice is chosen', async ({ page, seed }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await seed({ settings: { onboarded: false, voiceSet: true } });
  await page.goto('/');
  const marks = page.getByText(t('onboarding.progress', { n: 1, total: SETUP_STEPS }), { exact: true }).locator('+ *');
  await expect(marks).toBeVisible();
  const [first, second] = await marks.evaluate((el) => [...el.children].slice(0, 2).map((mark) => getComputedStyle(mark).backgroundColor));
  expect(first).not.toBe(second);
  const next = page.getByRole('button', { name: en['onboarding.next'] });
  // The gradient and the shadow are gone: only the edge says it is a button.
  expect(await border(next)).toBeGreaterThan(0);
  await next.click();
  await expect(page.getByRole('checkbox', { checked: true }).locator('svg')).toBeVisible();
});
