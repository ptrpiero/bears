import { midiToFrequency } from '../src/audio/midi';
import { noteName } from '../src/logic/singing';
import { voiceForRange } from '../src/logic/voices';
import { STORAGE_KEY } from '../src/storage';
import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

test.describe('onboarding', () => {
  test('first run: voice and level, then home; settings persist across a reload', async ({ page, seed }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(home(page).headerButton(en['stats.open'])).toBeHidden();

    await page.getByRole('radio', { name: new RegExp(`^${en['voice.A.name']}`) }).click();
    await page.getByRole('button', { name: en['onboarding.next'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.level'] })).toBeFocused();
    await page.getByRole('button', { name: en['experience.intermediate'] }).click();

    const h = home(page);
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.headerButton(en['stats.open'])).toBeVisible();

    await page.reload();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toHaveCount(0);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);
    expect(stored.settings).toMatchObject({ onboarded: true, voices: ['A'], level: 2, singLevel: 2 });
  });

  test('range check: a held low and high note pick the voice', async ({ page, seed, voice }) => {
    const [low, high] = [43, 62]; // G2 and D4: a bass range
    const expected = voiceForRange(low, high);
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await page.getByRole('button', { name: en['onboarding.measure'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.low'] })).toBeVisible();

    // The note is captured once held for HOLD_MS: "Next" appears then.
    const next = page.getByRole('button', { name: en['onboarding.next'] });
    await voice.sing(midiToFrequency(low));
    await expect(next).toBeVisible();
    await voice.silence();
    await expect(page.getByText(noteName(low, 'en'), { exact: true })).toBeVisible();
    await next.click();

    await expect(page.getByRole('heading', { name: en['onboarding.high'] })).toBeVisible();
    await voice.sing(midiToFrequency(high));
    await expect(next).toBeVisible();
    await voice.silence();
    await expect(page.getByText(noteName(high, 'en'), { exact: true })).toBeVisible();
    await next.click();

    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeVisible();
    await expect(page.getByRole('radio', { name: new RegExp(`^${en[`voice.${expected}.name`]}`) })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect.poll(() => voice.trackState()).toBe('ended');
  });
});
