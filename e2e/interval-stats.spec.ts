import { createT } from '../src/core/i18n/translations';
import { CONFUSED_MIN, TREND_MIN } from '../src/core/intervals/logic/stats';
import { test, expect } from './fixtures';
import { en, OFF_PITCH } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';
import { TOLERANCE_DEFAULT } from '../src/core/singing/logic/singing';

test('German listening detail fits a 320px statistics card', async ({ page, seed }) => {
  const t = createT('de');
  await page.setViewportSize({ width: 320, height: 568 });
  const stats = Array.from({ length: CONFUSED_MIN }, () => ({
    practice: 'choose', intervalId: 'M3', direction: 'ascending', chosen: 'M6', correct: false, date: new Date(),
  } as const));
  await seed({ settings: { language: 'de', practice: 'choose' }, stats });
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: t('stats.open') }).click();
  const detail = page.getByText(t('stats.confused', { name: t('interval.M6.short') }));
  await expect(detail).toBeVisible();
  expect(await detail.evaluate(el => [el, el.closest('li')!, el.closest('dialog')!]
    .every(node => node.scrollWidth <= node.clientWidth))).toBe(true);
});

test('retries contribute to the singing trend while the round counts once', async ({ page, seed, voice }) => {
  test.setTimeout(45_000);
  await seed({ settings: { practice: 'sing', singLevel: 1 } });
  await page.goto('/');
  const h = home(page);
  await h.start();
  const round = singRound(page, voice);
  await round.attempt(OFF_PITCH);
  const { target } = await round.readStrip();
  for (let i = 0; i < TREND_MIN; i++) await round.attempt(target - (2 * TOLERANCE_DEFAULT) / 100);
  await round.attempt(target);
  await expect(round.result('sing.hit')).toBeVisible();
  await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).click();
  await h.headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await expect(stats.getByRole('listitem')).toHaveCount(1);
  await expect(stats.getByRole('listitem')).toContainText(en['stats.trend.flat']);
  await expect(stats.getByText(en['stats.answers']).locator('..')).toContainText('1');
});
