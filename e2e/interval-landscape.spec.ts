import { intervalsForLevel, MAX_LEVEL } from '../src/core/intervals/logic/levels';
import { levelDownWindow } from '../src/core/intervals/logic/mastery';
import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { en, expectNotCovered, OFF_PITCH } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

test.use({ reducedMotion: 'reduce' });

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

for (const level of [1, 3, 4, MAX_LEVEL] as const) {
  test(`listening level ${level} keeps every control in view @landscape`, async ({ page, seed }) => {
    await seed({ settings: { practice: 'choose', level } });
    await page.goto('/');
    await home(page).start();
    const answers = page.getByRole('group', { name: en['answers.group'] })
      .or(page.getByRole('group', { name: en['answers.compare'] })).getByRole('button');
    const feedback = page.locator('section [aria-live="polite"][aria-atomic="true"]');
    const replay = page.getByRole('button', { name: new RegExp(en['exercise.replay']) });
    const check = async (label: string, shown: Locator) => {
      const action = page.getByRole('button', { name: label });
      for (const control of [action, shown]) {
        await expect(control).toBeInViewport({ ratio: 1 });
        await expectNotCovered(control);
      }
      await expect(answers).toHaveCount(intervalsForLevel(level).length);
      const boxes = await answers.evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().toJSON()));
      expect(new Set(boxes.map((b) => b.y)).size).toBeLessThanOrEqual(3);
      for (const box of boxes) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      for (const button of await answers.all()) {
        await expect(button).toBeInViewport({ ratio: 1 });
        await expectNotCovered(button);
      }
      await fits(page);
    };
    const original = page.viewportSize()!;
    await check(en['exercise.skip'], replay);
    if (original.width === 667) {
      await page.setViewportSize({ width: 568, height: 320 });
      await check(en['exercise.skip'], replay);
      await page.setViewportSize(original);
    }
    await answers.first().click();
    await check(en['exercise.next'], feedback);
    await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeFocused();
    if (original.width === 667) {
      await page.setViewportSize({ width: 568, height: 320 });
      await check(en['exercise.next'], feedback);
    }
  });
}

test('the largest listening grid stays tappable with autoplay off and a level offer @landscape', async ({ page, seed }) => {
  const stats = Array.from({ length: levelDownWindow(intervalsForLevel(MAX_LEVEL).length) - 1 }, () => ({
    practice: 'choose', level: MAX_LEVEL, intervalId: 'M3', direction: 'ascending', correct: false, date: new Date(),
  } as const));
  await seed({ settings: { practice: 'choose', level: MAX_LEVEL, autoPlay: false }, stats });
  await page.goto('/');
  await home(page).start();
  const answers = page.getByRole('group', { name: en['answers.group'] })
    .or(page.getByRole('group', { name: en['answers.compare'] })).getByRole('button');
  const play = page.getByRole('button', { name: en['exercise.play'], exact: true });
  const next = page.getByRole('button', { name: en['exercise.next'] });
  const skip = page.getByRole('button', { name: en['exercise.skip'] });
  const offer = page.getByRole('status');

  await expect(play).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await answers.first().tap();
  await expect(next).toBeFocused();
  await expect(offer).toBeInViewport({ ratio: 1 });
  await fits(page);
  await next.click();
  await expect(offer).toBeVisible();
  await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).focus();
  for (const control of [skip, ...(await offer.getByRole('button').all()), play, ...(await answers.all())]) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport({ ratio: 1 });
    await expectNotCovered(control);
  }
  await fits(page);
  await answers.last().tap();
  await expect(next).toBeFocused();
});

test('singing fits through silence, a miss and a hit @landscape', async ({ page, seed, voice }) => {
  await seed({ settings: { practice: 'sing', singGuide: true } });
  await page.goto('/');
  await home(page).start();
  const round = singRound(page, voice);
  const original = page.viewportSize()!;
  const checkSize = async (result = false) => {
    await fits(page);
    if (original.width === 667) {
      await page.setViewportSize({ width: 568, height: 320 });
      if (result) await expect(round.strip).toBeInViewport({ ratio: 1 });
      await fits(page);
      await page.setViewportSize(original);
    }
  };
  await expect(round.record).toBeInViewport({ ratio: 1 });
  await checkSize();
  await round.record.click();
  await expect(round.holdRing).toBeInViewport({ ratio: 1 });
  const quietAnnouncement = page.locator('[aria-live="polite"]').filter({ hasText: en['sing.quiet'] });
  await quietAnnouncement.waitFor();
  await expect(quietAnnouncement).toHaveText(en['sing.quiet']);
  await expect(page.locator('p[aria-hidden="true"]').filter({ hasText: en['sing.quiet'] })).toBeVisible();
  await checkSize();
  await round.stop.click();
  await round.attempt(OFF_PITCH);
  await expect(round.strip).toBeInViewport({ ratio: 1 });
  await expectNotCovered(round.compare);
  await checkSize(true);
  await round.attempt((await round.readStrip()).target);
  await expect(round.next).toBeFocused();
  for (const control of [round.next, round.compare, round.strip, round.stars(2, true),
    page.getByRole('button', { name: en['sing.retry'] }),
  ]) await expect(control).toBeInViewport({ ratio: 1 });
  await checkSize(true);
});
