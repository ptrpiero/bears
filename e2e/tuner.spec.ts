import { TUNER_HOLD_MS } from '../src/logic/tuner';
import { TOLERANCE_DEFAULT } from '../src/logic/singing';
import { noteName } from '../src/logic/singing';
import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

const A4 = 440;
/** Outside the default tolerance on either side, inside the ±50 cents of the nearest note. */
const OFF_CENTS = TOLERANCE_DEFAULT + 15;
const cents = (hz: number, c: number) => hz * 2 ** (c / 1200);

test('tuner: note, flat / in tune / sharp, stale after silence, mic off when leaving', async ({ page, seed, voice }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.tuner']).click();
  await h.tuner.getByRole('button', { name: en['tuner.start'] }).click();
  const tuner = page.getByRole('region', { name: en['pager.tuner'] });

  await voice.sing(A4);
  await expect(tuner).toHaveAttribute('data-status', 'in');
  await expect(tuner.getByText(noteName(69, 'en'), { exact: true })).toBeVisible();

  await voice.sing(cents(A4, -OFF_CENTS));
  await expect(tuner).toHaveAttribute('data-status', 'flat');
  await voice.sing(cents(A4, OFF_CENTS));
  await expect(tuner).toHaveAttribute('data-status', 'sharp');

  await voice.silence();
  await expect(tuner).toHaveAttribute('data-status', 'stale', { timeout: TUNER_HOLD_MS + 5000 });
  expect(await voice.trackState()).toBe('live');

  await h.tab(en['pager.train']).click();
  await expect.poll(() => voice.trackState()).toBe('ended');
  // Leaving the page while listening puts the chart back to rest too.
  await expect(tuner).toHaveAttribute('data-status', 'idle');
});

test('tuner: Stop turns the microphone off and the chart back to rest', async ({ page, seed, voice }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.tuner']).click();
  await h.tuner.getByRole('button', { name: en['tuner.start'] }).click();
  const tuner = page.getByRole('region', { name: en['pager.tuner'] });
  await voice.sing(A4);
  await expect(tuner).toHaveAttribute('data-status', 'in');

  await h.tuner.getByRole('button', { name: en['tuner.stop'] }).click();
  await expect(h.tuner.getByRole('button', { name: en['tuner.start'] })).toBeVisible();
  await expect(h.tuner.getByRole('button', { name: en['tuner.stop'] })).toHaveCount(0);
  await expect(tuner).toHaveAttribute('data-status', 'idle');
  await expect.poll(() => voice.trackState()).toBe('ended');
});

test('tuner: a denied microphone shows a message', async ({ page, seed, voice }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.tuner']).click();
  await voice.deny();
  await h.tuner.getByRole('button', { name: en['tuner.start'] }).click();
  await expect(h.tuner.getByRole('alert')).toHaveText(en['sing.micDenied']);
  await expect(page.getByRole('region', { name: en['pager.tuner'] })).toHaveAttribute('data-status', 'idle');
  await expect(h.tuner.getByRole('button', { name: en['tuner.start'] })).toBeEnabled();
});
