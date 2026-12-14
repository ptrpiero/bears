import { TUNER_HOLD_MS } from '../src/logic/tuner';
import { TOLERANCE_DEFAULT } from '../src/logic/singing';
import { noteName, spokenNoteName } from '../src/i18n/format';
import { midiToFrequency } from '../src/audio/midi';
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
  await h.tuner.getByRole('button', { name: en['tuner.startLabel'] }).click();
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
  await h.tuner.getByRole('button', { name: en['tuner.startLabel'] }).click();
  const tuner = page.getByRole('region', { name: en['pager.tuner'] });
  await voice.sing(A4);
  await expect(tuner).toHaveAttribute('data-status', 'in');

  await h.tuner.getByRole('button', { name: en['tuner.stop'] }).click();
  await expect(h.tuner.getByRole('button', { name: en['tuner.startLabel'] })).toBeVisible();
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
  await h.tuner.getByRole('button', { name: en['tuner.startLabel'] }).click();
  await expect(h.tuner.getByRole('alert')).toHaveText(en['sing.micDenied']);
  await expect(page.getByRole('region', { name: en['pager.tuner'] })).toHaveAttribute('data-status', 'idle');
  await expect(h.tuner.getByRole('button', { name: en['tuner.startLabel'] })).toBeEnabled();
});

test('tuner: reduced motion dims the idle example and leaves a stale altered note at full opacity', async ({ page, seed, voice }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed({ settings: { accidentals: 'flat' } });
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.tuner']).click();
  const lane = h.tuner.getByRole('img', { name: en['tuner.lane'] });
  const trail = lane.locator('svg');
  const endpoint = lane.locator('svg + span');
  for (const demo of [trail, endpoint]) {
    await expect(demo).toHaveCSS('opacity', '0.4');
    expect(await demo.evaluate(el => el.getAnimations().length)).toBe(0);
  }
  await expect(endpoint).toHaveCSS('box-shadow', 'none');

  await h.tuner.getByRole('button', { name: en['tuner.startLabel'] }).click();
  await expect(trail).toHaveCount(0);
  const midi = 70;
  await voice.sing(midiToFrequency(midi));
  const live = h.tuner.locator('[aria-live="polite"]');
  await expect(live).toHaveText(`${spokenNoteName(midi, 'en', 'flat')}, ${en['tuner.in']}`);
  const readout = h.tuner.getByText(noteName(midi, 'en', 'flat').slice(0, -1), { exact: true }).locator('..');
  await voice.silence();
  await expect(h.tuner.getByRole('region', { name: en['pager.tuner'] })).toHaveAttribute('data-status', 'stale', { timeout: TUNER_HOLD_MS + 5000 });
  await expect(readout).toHaveCSS('opacity', '1');
  const expected = await readout.evaluate(el => getComputedStyle(el).getPropertyValue('--muted').trim());
  // Express both computed values in the same colour syntax.
  const muted = await page.evaluate(value => {
    const span = document.createElement('span');
    span.style.color = value;
    document.body.append(span);
    const computed = getComputedStyle(span).color;
    span.remove();
    return computed;
  }, expected);
  await expect(readout).toHaveCSS('color', muted);
});
