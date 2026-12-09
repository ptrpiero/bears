import { midiToFrequency } from '../src/audio/midi';
import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

/**
 * Halfway between two semitones: at least 50 cents from every possible target, so it is never a hit
 * with the default tolerance (25 cents), whatever question the seeded RNG asks.
 */
const OFF_PITCH = 61.5;

test.describe('singing', () => {
  test.beforeEach(async ({ page, seed }) => {
    await seed({ settings: { practice: 'sing', singLevel: 1, voices: ['S'] } });
    await page.goto('/');
  });

  test('a miss reveals the target; singing it then is a hit worth 2 stars', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    await round.attempt(OFF_PITCH);
    await expect(round.result('sing.hit')).toHaveCount(0);
    const { target } = await round.readStrip();

    await round.attempt(target);
    await expect(round.result('sing.hit')).toBeVisible();
    await expect(round.stars(2, true)).toBeVisible();
    await expect(round.next).toBeFocused();
  });

  test('holding the target note finishes the round while the voice goes on', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    await round.attempt(OFF_PITCH);
    const { target } = await round.readStrip();

    await round.record.click();
    await expect(round.stop).toBeVisible();
    // No silence: only the held hit (HIT_HOLD_MS, well under MAX_ATTEMPT_MS) can end this attempt.
    await voice.sing(midiToFrequency(target));
    await expect(round.result('sing.hit')).toBeVisible();
    await expect(round.stars(2, true)).toBeVisible();
    await expect(round.next).toBeFocused();
    await voice.silence();
  });

  test('three wrong attempts end the round with 0 stars', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    for (let i = 0; i < 3; i++) await round.attempt(OFF_PITCH);
    await expect(round.stars(0)).toBeVisible();
  });

  test('the target sung an octave lower is a hit', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    await round.attempt(OFF_PITCH);
    const { target } = await round.readStrip();
    await round.attempt(target - 12);
    await expect(round.result('sing.hit')).toBeVisible();
  });

  test('a denied microphone shows a message and nothing breaks', async ({ page, voice }) => {
    await voice.deny();
    await home(page).start();
    await expect(page.getByText(en['sing.micDenied'])).toBeVisible();
    await expect(singRound(page, voice).record).toBeVisible();
  });

  test('the hold ring fills on a held note, in tune or not, and leaves with the attempt', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    await expect(round.holdRing).toHaveCount(0);
    await round.record.click();
    await expect(round.holdRing).toHaveAttribute('aria-valuenow', '0');
    await voice.sing(midiToFrequency(OFF_PITCH));
    await expect(round.holdRing).toHaveAttribute('aria-valuenow', '100');
    await voice.silence();
    await expect(round.result('sing.miss').or(round.result('sing.close'))).toBeVisible();
    await expect(round.holdRing).toHaveCount(0);
  });

  test('a second tap on the record button stops the recording', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    await round.record.click();
    await expect(round.stop).toBeVisible();
    await round.stop.click();
    await expect(round.record).toBeVisible();
    await expect(round.result('sing.noVoice')).toBeVisible();
  });
});
