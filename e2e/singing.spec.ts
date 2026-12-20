import { OCTAVE_VERIFIED_FROM_LEVEL } from '../src/core/singing/logic/singing';
import { midiToFrequency } from '../src/shared/audio/midi';
import { HOLD_RING_LENGTH } from '../src/core/singing/components/holdRing';
import { test, expect } from './fixtures';
import { en, OFF_PITCH, t } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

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
    // Keep singing until the stable hold ends the attempt.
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
    await expect(page.getByRole('button', { name: en['sing.retry'] })).toBeVisible();
    // The same session goes on by ear.
    await page.getByRole('button', { name: en['sing.listenInstead'] }).click();
    await expect(page.getByRole('group', { name: en['answers.group'] })).toBeVisible();
  });

  test('holding an off-pitch note fills the ring and closes the attempt during singing', async ({ page, voice }) => {
    await home(page).start();
    const round = singRound(page, voice);
    const reference = page.getByRole('button', { name: new RegExp(`^${en['sing.listen']}`) });
    await reference.click();
    await expect(page.getByRole('button', { name: t('exercise.playing', { label: en['sing.listen'] }) })).toBeVisible();
    await expect(round.holdRing).toHaveCount(0);

    await round.record.click();
    await expect(page.getByRole('button', { name: en['sing.listen'], exact: true })).toBeDisabled();
    await expect(round.holdRing).toHaveAttribute('aria-valuenow', '0');
    const ring = await round.holdRing.elementHandle();
    await voice.sing(midiToFrequency(OFF_PITCH));
    try {
      await expect(round.result('sing.miss').or(round.result('sing.close'))).toBeVisible();
      await expect(round.holdRing).toHaveCount(0);
      expect(await ring.evaluate(node => node.getAttribute('aria-valuenow'))).toBe(String(HOLD_RING_LENGTH));
      await expect(round.stars(2)).toBeVisible();
    } finally {
      await voice.silence();
    }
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

test('level 2 rejects the complementary interval or starting octave and compares the real pitches @layout', async ({ page, seed, voice }) => {
  await seed({ settings: { practice: 'sing', singLevel: 1 } });
  await page.goto('/');
  const h = home(page);
  await h.training.getByRole('button', { name: t('level.n', { n: 1 }) }).click();
  await page.getByRole('dialog', { name: en['start.level'] })
    .getByText(t('level.n', { n: OCTAVE_VERIFIED_FROM_LEVEL }), { exact: true }).click();
  await h.start();
  const round = singRound(page, voice);
  await round.attempt(OFF_PITCH);
  const { start, target } = await round.readStrip();
  const sung = target - 12;
  await round.attempt(sung);
  const message = en[sung < start ? 'sing.otherDirection' : 'sing.octaveBelow'];
  await expect(round.result('sing.close')).toBeVisible();
  await expect(page.getByRole('status')).toContainText(message);
  await expect(page.getByText(message, { exact: true })).toBeVisible();
  await expect(round.result('sing.hit')).toHaveCount(0);
  await expect(round.record).toBeInViewport();
  expect((await round.readStrip()).sung).toBe(sung);
  const viewport = page.viewportSize()!;
  if (viewport.width > viewport.height) {
    await page.setViewportSize({ width: 568, height: 320 });
    await expect(page.getByText(message, { exact: true })).toBeInViewport({ ratio: 1 });
    await expect(round.record).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    await page.setViewportSize(viewport);
  }

  await round.attempt(target);
  await expect(round.result('sing.hit')).toBeVisible();
  await expect(round.stars(2, true)).toBeVisible();
  await expect(page.getByText(message, { exact: true })).toHaveCount(0);
  await expect(round.next).toBeFocused();
});
