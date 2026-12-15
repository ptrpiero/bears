import { midiToFrequency } from '../src/audio/midi';
import { levelsForExperience } from '../src/logic/levels';
import { noteName } from '../src/i18n/format';
import { voicesForRange, VOICES, type Voice } from '../src/logic/voices';
import { STORAGE_KEY } from '../src/storage';
import { test, expect, type Page } from './fixtures';
import { bringToForeground, en, sendToBackground } from './helpers';
import { home } from './pages/home';

const voiceCard = (page: Page, v: Voice) =>
  page.getByRole('checkbox', { name: new RegExp(`^${en[`voice.${v}.name`]}`) });

test.describe('onboarding', () => {
  test('first run: voice and level, then home; settings persist across a reload', async ({ page, seed }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(home(page).headerButton(en['stats.open'])).toBeHidden();

    // Soprano is chosen by default: Alto in its place.
    await voiceCard(page, 'A').click();
    await voiceCard(page, 'S').click();
    await expect(voiceCard(page, 'S')).toHaveAttribute('aria-checked', 'false');
    await page.getByRole('button', { name: en['onboarding.next'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.level'] })).toBeFocused();
    await page.getByRole('button', { name: en['experience.advanced'] }).click();

    const h = home(page);
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.headerButton(en['stats.open'])).toBeVisible();

    await page.reload();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toHaveCount(0);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);
    expect(stored.settings).toMatchObject({ onboarded: true, voices: ['A'], ...levelsForExperience('advanced') });
  });

  test('range check: Measure restarts capture after returning to the foreground', async ({ page, seed, voice }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    const measure = page.getByRole('button', { name: en['onboarding.measure'] });
    const low = page.getByRole('heading', { name: en['onboarding.low'] });
    await measure.click();
    await expect(low).toBeFocused();
    await expect.poll(() => voice.trackState()).toBe('live');

    await sendToBackground(page);
    await expect.poll(() => voice.trackState()).toBe('ended');
    await bringToForeground(page);
    await expect(measure).toBeVisible();
    await measure.click();
    await expect(low).toBeFocused();
    await expect(measure).toHaveCount(0);
    await expect.poll(() => voice.trackState()).toBe('live');

    const midi = 55;
    await voice.sing(midiToFrequency(midi));
    await expect(page.getByRole('button', { name: en['onboarding.next'] })).toBeVisible();
    await expect(page.getByText(noteName(midi, 'en'), { exact: true })).toBeVisible();
  });

  test('range check: a held low and high note choose every voice that fits', async ({ page, seed, voice }) => {
    const [low, high] = [55, 67]; // G3 and G4: where Alto and Tenor overlap
    const expected = voicesForRange(low, high);
    expect(expected.length).toBeGreaterThan(1);
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await page.getByRole('button', { name: en['onboarding.measure'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.low'] })).toBeVisible();

    // The note is captured once held for HOLD_MS: the hold ring is full and "Next" appears then.
    const next = page.getByRole('button', { name: en['onboarding.next'] });
    const ring = page.getByRole('progressbar', { name: en['sing.noteHeld'] });
    await expect(ring).toHaveAttribute('aria-valuenow', '0');
    await voice.sing(midiToFrequency(low));
    await expect(next).toBeVisible();
    await expect(ring).toHaveAttribute('aria-valuenow', '100');
    await voice.silence();
    await expect(page.getByText(noteName(low, 'en'), { exact: true })).toBeVisible();
    await next.click();

    await expect(page.getByRole('heading', { name: en['onboarding.high'] })).toBeVisible();
    await expect(ring).toHaveAttribute('aria-valuenow', '0');
    await voice.sing(midiToFrequency(high));
    await expect(next).toBeVisible();
    await voice.silence();
    await expect(page.getByText(noteName(high, 'en'), { exact: true })).toBeVisible();
    await next.click();

    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeVisible();
    for (const v of VOICES) {
      await expect(voiceCard(page, v)).toHaveAttribute('aria-checked', String(expected.includes(v)));
    }
    await expect.poll(() => voice.trackState()).toBe('ended');

    await next.click();
    await page.getByRole('button', { name: en['experience.beginner'] }).click();
    await expect(home(page).tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);
    expect(stored.settings.voices).toEqual(expected);
    expect(stored.settings.measuredRange).toEqual({ low, high });
  });
});
