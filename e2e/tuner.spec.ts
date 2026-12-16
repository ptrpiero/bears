import { TUNER_HOLD_MS } from '../src/shared/logic/hold';
import { TUNER_IN_TUNE_CENTS, TUNER_LEAVE_IN_TUNE_CENTS } from '../src/core/singing/logic/tuner';
import { DICTIONARIES } from '../src/test/dictionaries';
import { noteName, spokenNoteName } from '../src/core/i18n/format';
import { midiToFrequency } from '../src/shared/audio/midi';
import { test, expect } from './fixtures';
import { bringToForeground, en, sendToBackground } from './helpers';
import { home } from './pages/home';

const A4 = 440;
/** Outside the tuner band on either side, inside the ±50 cents of the nearest note. */
const OFF_CENTS = TUNER_LEAVE_IN_TUNE_CENTS + 15;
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

test('tuner: the reference masks capture, follows pitch class and stops in the background', async ({ page, seed, voice }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.tuner']).click();
  await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
  await h.tuner.getByRole('button', { name: en['tuner.startLabel'] }).click();
  const tuner = page.getByRole('region', { name: en['pager.tuner'] });
  const reference = tuner.getByRole('button', { name: en['tuner.reference'] });

  await expect(reference).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Tab');
  await expect(reference).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tuner).toHaveAttribute('data-status', 'idle');
  const target = 60;
  await voice.sing(midiToFrequency(target));
  await expect(tuner).toHaveAttribute('data-status', 'in');
  await expect(reference).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(reference).toBeFocused();
  await expect(tuner).toHaveAttribute('data-reference', 'true');
  await expect(tuner).toHaveAttribute('data-sounding', 'true');

  await voice.sing(cents(midiToFrequency(target - 12), TUNER_IN_TUNE_CENTS + 9));
  await expect(tuner).toHaveAttribute('data-status', 'reference');
  await expect(tuner).toHaveAttribute('data-sounding', 'false');
  await expect(tuner).toHaveAttribute('data-status', 'sharp');
  await expect(tuner).toHaveAttribute('data-reference', 'true');
  await expect(tuner.getByText(noteName(target, 'en'), { exact: true })).toBeVisible();

  await voice.sing(midiToFrequency(target + 4));
  await expect(tuner).toHaveAttribute('data-reference', 'false');
  await expect(tuner).toHaveAttribute('data-status', 'in');
  await reference.click();
  await expect(tuner).toHaveAttribute('data-sounding', 'true');
  await sendToBackground(page);
  await expect.poll(() => voice.trackState()).toBe('ended');
  await expect(tuner).toHaveAttribute('data-status', 'idle');
  await expect(tuner).toHaveAttribute('data-reference', 'false');
  await expect(reference).toHaveCount(0);
  await bringToForeground(page);
  await expect(tuner.getByRole('button', { name: en['tuner.startLabel'] })).toBeVisible();
});

for (const viewport of [{ width: 320, height: 640 }, { width: 667, height: 375 }, { width: 568, height: 320 }]) {
  test(`tuner: Stop and Reference fit at ${viewport.width} × ${viewport.height} @layout`, async ({ page, seed }) => {
    const de = DICTIONARIES.de;
    await page.setViewportSize(viewport);
    await seed({ settings: { language: 'de' } });
    await page.goto('/');
    const tab = page.getByRole('tab', { name: de['pager.tuner'] });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const tuner = page.getByRole('region', { name: de['pager.tuner'] });
    await tuner.getByRole('button', { name: de['tuner.startLabel'] }).click();
    const stop = tuner.getByRole('button', { name: de['tuner.stop'] });
    const reference = tuner.getByRole('button', { name: de['tuner.reference'] });
    const lane = tuner.getByRole('img', { name: de['tuner.lane'] });
    await expect(stop).toBeInViewport({ ratio: 1 });
    await expect(reference).toBeInViewport({ ratio: 1 });
    const stopBox = (await stop.boundingBox())!;
    const referenceBox = (await reference.boundingBox())!;
    const laneBox = (await lane.boundingBox())!;
    expect(referenceBox.height).toBeGreaterThanOrEqual(44);
    expect(referenceBox.width).toBeGreaterThanOrEqual(44);
    expect(stopBox.x + stopBox.width).toBeLessThanOrEqual(referenceBox.x);
    if (viewport.width > viewport.height) {
      expect(referenceBox.x + referenceBox.width).toBeLessThanOrEqual(laneBox.x);
    }
  });
}
