import { midiToFrequency } from '../src/audio/midi';
import { test, expect } from './fixtures';
import { bringToForeground, en, sendToBackground, SING_MS } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

/** Off any semitone by a quarter tone: never a hit (see singing.spec.ts). */
const OFF_PITCH = 61.5;

test('tuner: going to the background turns the microphone off', async ({ page, seed, voice }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.tuner']).click();
  await h.tuner.getByRole('button', { name: en['tuner.start'] }).click();
  await voice.sing(440);
  await expect(page.getByRole('region', { name: en['pager.tuner'] })).toHaveAttribute('data-status', 'in');

  await sendToBackground(page);
  await expect.poll(() => voice.trackState()).toBe('ended');
  await expect(h.tuner.getByRole('button', { name: en['tuner.start'] })).toBeVisible();
  await expect(page.getByRole('region', { name: en['pager.tuner'] })).toHaveAttribute('data-status', 'idle');
});

test('singing: after the background, recording asks for the microphone again and works', async ({ page, seed, voice }) => {
  await seed({ settings: { practice: 'sing' } });
  await page.goto('/');
  await home(page).start();
  await expect.poll(() => voice.trackState()).toBe('live');

  await sendToBackground(page);
  await expect.poll(() => voice.trackState()).toBe('ended');
  await bringToForeground(page);

  const round = singRound(page, voice);
  await round.attempt(OFF_PITCH);
  await expect.poll(() => voice.trackState()).toBe('live');
  const { target } = await round.readStrip();
  // The audio engine was suspended in the background: playback resumes on the next tap.
  await page.getByRole('button', { name: new RegExp(`^${en['sing.listen']}`) }).click();
  await round.attempt(target);
  await expect(round.result('sing.hit')).toBeVisible();
});

test('singing: going to the background mid-attempt drops the attempt without costing a star', async ({ page, seed, voice }) => {
  await seed({ settings: { practice: 'sing' } });
  await page.goto('/');
  await home(page).start();
  const round = singRound(page, voice);
  await round.record.click();
  await expect(round.stop).toBeVisible();
  await voice.sing(midiToFrequency(OFF_PITCH));
  // A whole note is sung before the interruption: evaluated, it would be a miss.
  await page.waitForTimeout(SING_MS);

  await sendToBackground(page);
  await expect.poll(() => voice.trackState()).toBe('ended');
  // Regression (#54): the round stayed in recording ("Done") and the attempt was scored on the next tap.
  await expect(round.record).toBeVisible();
  await expect(round.stop).toHaveCount(0);
  await expect(round.strip).toHaveCount(0);
  await expect(round.stars(3)).toBeVisible();

  await bringToForeground(page);
  await voice.silence();
  await round.attempt(OFF_PITCH);
  await expect(round.result('sing.miss')).toBeVisible();
  // The first attempt that counts: a miss leaves 2 stars.
  await expect(round.stars(2)).toBeVisible();
  expect(await voice.liveTracks()).toBe(1);
});
