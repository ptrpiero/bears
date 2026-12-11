import { test, expect, type Page } from './fixtures';
import { bringToForeground, en, expectNotCovered, sendToBackground } from './helpers';
import { degreesSing, openDegrees } from './pages/degrees';
import { home } from './pages/home';

/**
 * Halfway between two semitones: at least 50 cents from every target, so it is never a hit with the default
 * tolerance, whatever degree and key the seeded RNG asks (as in singing.spec.ts).
 */
const OFF_PITCH = 61.5;

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  expect(scrollWidth, 'document wider than the viewport').toBeLessThanOrEqual(innerWidth);
}

test.describe('Degrees: Sing', () => {
  test.beforeEach(async ({ page, seed }) => {
    await seed({ features: { degrees: true }, functional: { practice: 'sing' } });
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

  test('the toggle never starts the microphone; Start does, and background and Home stop it', async ({ page, voice }) => {
    const degrees = await openDegrees(page);
    await degrees.practice('practice.choose').click();
    await degrees.practice('practice.sing').click();
    await expect(degrees.practice('practice.sing')).toHaveAttribute('aria-pressed', 'true');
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
    await expect(home(page).tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('Degrees: Sing fits the screen @layout', () => {
  test('the page, a miss and a hit: nothing wider than the screen, record, resolution and Next in view', async ({ page, seed, voice }) => {
    await seed({ features: { degrees: true }, functional: { practice: 'sing' } });
    await page.goto('/');
    const degrees = await openDegrees(page);
    const overflow = await home(page).degrees.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow, 'the Degrees page scrolls vertically').toBeLessThanOrEqual(0);
    await expect(degrees.start).toBeInViewport();
    await degrees.start.click();

    const round = degreesSing(page, voice);
    await expect(round.record).toBeInViewport();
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
  });
});
