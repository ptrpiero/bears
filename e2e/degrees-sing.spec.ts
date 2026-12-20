import { midiToFrequency } from '../src/shared/audio/midi';
import { HOLD_RING_LENGTH } from '../src/core/singing/components/holdRing';
import { test, expect } from './fixtures';
import { formatPercent } from '../src/core/i18n/format';
import { MAX_POINTS } from '../src/core/singing/logic/points';
import { SING_MASTERY_ROUNDS } from '../src/test/functional';
import { bringToForeground, en, expectNoHorizontalOverflow, expectNotCovered, OFF_PITCH, sendToBackground } from './helpers';
import { degreesSing, openDegrees } from './pages/degrees';
import { home } from './pages/home';

test.describe('Degrees: Sing', () => {
  test.beforeEach(async ({ page, seed }) => {
    await seed({ functional: { practice: 'sing' } });
    await page.goto('/');
  });

  test('a miss shows how far off; the degree sung right is a hit and its resolution plays', async ({ page, voice }) => {
    const degrees = await openDegrees(page);
    await degrees.start.click();
    const round = degreesSing(page, voice);
    await expect(round.heading).toBeVisible();
    await expect(round.cadence).toBeFocused();

    await round.attempt(OFF_PITCH);
    await expect(round.result('sing.hit')).toHaveCount(0);
    await expect(round.stars(2)).toBeVisible();
    const target = await round.target(OFF_PITCH);

    // An octave down: the degree is right in any octave.
    await round.attempt(target - 12);
    await expect(round.result('sing.hit')).toBeVisible();
    await expect(round.stars(2, true)).toBeVisible();
    await expect(round.resolutionPlaying).toBeVisible();
    await expect(round.next).toBeFocused();
  });

  test('a held off-pitch note fills the ring and ends while the voice goes on', async ({ page, voice }) => {
    const degrees = await openDegrees(page);
    await degrees.start.click();
    const round = degreesSing(page, voice);
    await round.record.click();
    await expect(round.holdRing).toHaveAttribute('aria-valuenow', '0');
    const ring = await round.holdRing.elementHandle();
    await voice.sing(midiToFrequency(OFF_PITCH));
    try {
      await expect(round.result('sing.miss').or(round.result('sing.close'))).toBeVisible();
      await expect(round.holdRing).toHaveCount(0);
      expect(await ring.evaluate(node => node.getAttribute('aria-valuenow'))).toBe(String(HOLD_RING_LENGTH));
      await expect(round.stars(MAX_POINTS - 1)).toBeVisible();
      await expect(round.record).toBeEnabled();
    } finally {
      await voice.silence();
    }
  });

  test('the tonic drone sounds and is a hint; the round shows in the Degrees Sing statistics', async ({ page, voice }) => {
    const degrees = await openDegrees(page);
    await degrees.start.click();
    const round = degreesSing(page, voice);
    await expect(round.heading).toBeVisible();
    await round.drone.click();
    await expect(round.dronePlaying).toBeVisible();
    await expect(round.stars(1)).toBeVisible();

    await round.attempt(OFF_PITCH);
    await round.attempt(await round.target(OFF_PITCH));
    await expect(round.result('sing.hit')).toBeVisible();
    await expect(round.stars(1, true)).toBeVisible();

    await round.home.click();
    await home(page).header.getByRole('button', { name: en['stats.open'] }).click();
    const sheet = page.getByRole('dialog', { name: en['stats.title'] });
    await expect(sheet.getByRole('radio', { name: en['stats.section.degrees'] })).toBeChecked();
    await expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
    await expect(sheet.getByText(en['stats.score'], { exact: true }).locator('..')).toContainText(formatPercent('en', (1 / MAX_POINTS) * 100));
  });

  test('the toggle never starts the microphone; Start does, and background and Home stop it', async ({ page, voice }) => {
    const degrees = await openDegrees(page);
    await degrees.practice('practice.choose').locator('..').click();
    await degrees.practice('practice.sing').locator('..').click();
    await expect(degrees.practice('practice.sing')).toBeChecked();
    expect(await voice.trackState()).toBeNull();

    await degrees.start.click();
    const round = degreesSing(page, voice);
    await expect.poll(() => voice.liveTracks()).toBe(1);

    await sendToBackground(page);
    await expect.poll(() => voice.liveTracks()).toBe(0);
    await bringToForeground(page);
    // The record tap asks for the microphone again, and the round goes on.
    await round.attempt(OFF_PITCH);
    await expect(round.gauge).toBeVisible();
    await expect.poll(() => voice.liveTracks()).toBe(1);

    await round.home.click();
    await expect.poll(() => voice.liveTracks()).toBe(0);
    await expect(home(page).degreesChoice).toBeChecked();
  });
});

test.describe('Degrees: Sing fits the screen @layout', () => {
  test('the page, a miss and a hit: nothing wider than the screen, record, drone, resolution, Next and the level offer in view', async ({ page, seed, voice }) => {
    // Level 1 already mastered in Sing: the hit brings the level offer.
    const sung = (['1', '3', '5'] as const).flatMap((degree) => Array.from({ length: SING_MASTERY_ROUNDS }, () => ({ degree, points: MAX_POINTS as 3 })));
    await seed({ functional: { practice: 'sing', sung } });
    await page.goto('/');
    const degrees = await openDegrees(page);
    const overflow = await home(page).degrees.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow, 'the Degrees page scrolls vertically').toBeLessThanOrEqual(0);
    await expect(degrees.start).toBeInViewport();
    await degrees.start.click();

    const round = degreesSing(page, voice);
    await expect(round.record).toBeInViewport();
    await expect(round.drone).toBeInViewport({ ratio: 1 });
    await expectNotCovered(round.drone);
    await expectNoHorizontalOverflow(page);

    await round.record.click();
    await expect(round.holdRing).toBeInViewport({ ratio: 1 });
    await expectNotCovered(round.stop);
    await round.stop.click();

    await round.attempt(OFF_PITCH);
    await expect(round.record).toBeInViewport();
    await expect(round.resolution).toBeInViewport({ ratio: 1 });
    await expectNotCovered(round.resolution);
    await expectNoHorizontalOverflow(page);

    await round.attempt(await round.target(OFF_PITCH));
    await expect(round.next).toBeInViewport();
    await expect(round.acceptLevel(2)).toBeVisible();
    await expectNotCovered(round.acceptLevel(2));
    await expectNotCovered(round.next);
    await expectNoHorizontalOverflow(page);
  });
});
