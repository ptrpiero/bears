import { test, expect } from './fixtures';
import { bringToForeground, en, sendToBackground } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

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
  await round.attempt(61.5);
  await expect.poll(() => voice.trackState()).toBe('live');
  const { target } = await round.readStrip();
  // The audio engine was suspended in the background: playback resumes on the next tap.
  await page.getByRole('button', { name: new RegExp(`^${en['sing.listen']}`) }).click();
  await round.attempt(target);
  await expect(round.result('sing.hit')).toBeVisible();
});
