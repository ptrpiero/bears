import { midiToFrequency } from '../src/shared/audio/midi';
import { levelsForExperience } from '../src/core/intervals/logic/levels';
import { noteName } from '../src/core/i18n/format';
import { createT } from '../src/core/i18n/translations';
import { SETUP_STEPS } from '../src/features/onboarding/app/onboardingFlow';
import { voicesForRange, VOICES, type Voice } from '../src/core/music/logic/voices';
import { FUNCTIONAL_KEY } from '../src/test/functional';
import { ADAPTIVE_KEY, STATS_KEY, STORAGE_KEY } from '../src/core/storage/storage';
import { test, expect, type Page } from './fixtures';
import { bringToForeground, en, expectNoHorizontalOverflow, openVoiceStep, sendToBackground, SING_MS, t, waitForAppFont } from './helpers';
import { home } from './pages/home';

const voiceCard = (page: Page, v: Voice) =>
  page.getByRole('checkbox', { name: new RegExp(`^${en[`voice.${v}.name`]}`) });

test.describe('onboarding', () => {
  test('first run: welcome, voice and level, then home; settings persist across a reload', async ({ page, seed }) => {
    await seed({ settings: { onboarded: false, voiceSet: false } });
    await page.goto('/');
    const step = (n: number) => page.getByText(t('onboarding.progress', { n, total: SETUP_STEPS }), { exact: true });
    await expect(page.getByRole('heading', { name: en['onboarding.welcome'] })).toBeVisible();
    await expect(step(1)).toBeVisible();
    await openVoiceStep(page);
    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeFocused();
    await expect(step(2)).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(home(page).headerButton(en['stats.open'])).toBeHidden();

    // Nobody is a soprano by default: Next waits for a choice.
    for (const v of VOICES) await expect(voiceCard(page, v)).not.toBeChecked();
    await expect(page.getByRole('button', { name: en['onboarding.next'] })).toBeDisabled();
    await voiceCard(page, 'A').click();
    await page.getByRole('button', { name: en['onboarding.next'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.level'] })).toBeFocused();
    await expect(step(3)).toBeVisible();
    await page.getByRole('button', { name: en['experience.advanced'] }).click();

    const h = home(page);
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.headerButton(en['stats.open'])).toBeVisible();

    await page.reload();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: en['onboarding.welcome'] })).toHaveCount(0);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);
    expect(stored.settings).toMatchObject({ onboarded: true, voices: ['A'], voiceSet: true, practice: 'choose', ...levelsForExperience('advanced') });
  });

  test('Skip at the welcome leaves the voice for the first Start in Sing', async ({ page, seed }) => {
    await seed({ settings: { onboarded: false, voiceSet: false } });
    await page.goto('/');
    await page.getByRole('button', { name: en['onboarding.skip'] }).click();
    const h = home(page);
    await h.practice('practice.sing').locator('..').click();
    await h.startButton.click();
    await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeFocused();
    await expect(page.getByText(t('onboarding.progress', { n: 2, total: SETUP_STEPS }))).toHaveCount(0);
  });

  test('the setup run again takes the focus from Settings, and gives it to Start of In key', async ({ page, seed }) => {
    await seed({ settings: { trainingDomain: 'degrees', voiceSet: true } });
    await page.goto('/');
    const h = home(page);
    await h.headerButton(en['app.settings']).click();
    await page.getByRole('dialog', { name: en['settings.title'] }).getByRole('button', { name: en['settings.setup'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.welcome'] })).toBeFocused();
    await page.getByRole('button', { name: en['onboarding.skip'] }).click();
    await expect(h.degreesChoice).toBeChecked();
    await expect(h.startButton).toBeFocused();
  });

  test('the range check opened from Settings takes the focus', async ({ page, seed }) => {
    await seed({ settings: { practice: 'sing', measuredRange: { low: 52, high: 70 } } });
    await page.goto('/');
    await home(page).headerButton(en['app.settings']).click();
    await page.getByRole('dialog', { name: en['settings.title'] }).getByRole('button', { name: en['settings.measure'] }).click();
    await expect(page.getByRole('heading', { name: en['onboarding.low'] })).toBeFocused();
  });

  for (const language of ['en', 'de'] as const) {
    test(`${language}: every step fits a 320 px phone`, async ({ page, seed }) => {
      const tl = createT(language);
      await page.setViewportSize({ width: 320, height: 568 });
      await seed({ settings: { onboarded: false, language, measuredRange: { low: 52, high: 70 } } });
      await page.goto('/');
      await waitForAppFont(page);
      const next = page.getByRole('button', { name: tl('onboarding.next'), exact: true });
      for (let n = 1; n <= SETUP_STEPS; n++) {
        const step = page.getByText(tl('onboarding.progress', { n, total: SETUP_STEPS }), { exact: true });
        await expect(step).toBeVisible();
        const skip = page.getByRole('button', { name: tl('onboarding.skip'), exact: true });
        await expect(skip).toBeInViewport({ ratio: 1 });
        const [stepBox, skipBox] = await Promise.all([step.boundingBox(), skip.boundingBox()]);
        expect(stepBox && skipBox && stepBox.x + stepBox.width <= skipBox.x, 'the step runs into Skip').toBe(true);
        await expectNoHorizontalOverflow(page);
        if (n === SETUP_STEPS) break;
        await expect(next).toBeInViewport({ ratio: 1 });
        await next.click();
      }
      await expect(page.getByRole('button', { name: tl('placement.start') })).toBeInViewport({ ratio: 1 });
    });
  }

  test('range check: Measure restarts capture after returning to the foreground', async ({ page, seed, voice }) => {
    await seed({ settings: { onboarded: false, voiceSet: false } });
    await page.goto('/');
    await openVoiceStep(page);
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

  test('range check: the measured range is selected and persists', async ({ page, seed, voice }) => {
    const [low, high] = [55, 67]; // G3 and G4: where Alto and Tenor overlap
    const expected = voicesForRange(low, high);
    expect(expected.length).toBeGreaterThan(1);
    await seed({ settings: { onboarded: false, voiceSet: false } });
    await page.goto('/');
    await openVoiceStep(page);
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
    await expect(page.getByRole('checkbox', { name: new RegExp(en['voice.mine']) })).toBeChecked();
    for (const v of VOICES) await expect(voiceCard(page, v)).not.toBeChecked();
    await expect.poll(() => voice.trackState()).toBe('ended');

    await next.click();
    await page.getByRole('button', { name: en['experience.beginner'] }).click();
    await expect(home(page).tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);
    expect(stored.settings.voices).toEqual(expected);
    expect(stored.settings.measuredRange).toEqual({ low, high });
  });
});

test('placement in short landscape keeps both parts in view and leaves history untouched', async ({ page, seed, voice }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await seed({ settings: { onboarded: false, measuredRange: { low: 52, high: 70 }, autoPlay: false, tolerance: 15 } });
  await page.goto('/');
  await openVoiceStep(page);
  await expect(page.getByRole('checkbox', { name: new RegExp(en['voice.mine']) })).toBeInViewport({ ratio: 1 });
  const next = page.getByRole('button', { name: en['onboarding.next'] });
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await page.getByRole('button', { name: en['placement.start'] }).click();

  for (const [i, count] of [3, 5, 8, 12, 12].entries()) {
    await expect(page.getByRole('img', { name: t('placement.ear.progress', { n: i + 1, total: 5 }) })).toBeVisible();
    const play = page.getByRole('button', { name: en['exercise.play'] });
    await expect(play).toBeFocused();
    await play.click();
    const answers = page.getByRole('group', { name: en['answers.group'] }).getByRole('button');
    await expect(answers).toHaveCount(count);
    await expect(answers.last()).toBeInViewport({ ratio: 1 });
    await answers.first().click();
  }

  for (let n = 1; n <= 3; n++) {
    await expect(page.getByRole('img', { name: t('placement.voice.progress', { n, total: 3 }) })).toBeVisible();
    const record = page.getByRole('button', { name: en['sing.record'] });
    await expect(record).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: en['sing.listen'] }).click();
    await record.click();
    const stop = page.getByRole('button', { name: en['sing.stop'] });
    await expect(stop).toBeVisible();
    await voice.sing(midiToFrequency(60));
    await page.waitForTimeout(SING_MS);
    await stop.click();
    await voice.silence();
  }

  await expect(page.getByRole('heading', { name: en['placement.result'] })).toBeFocused();
  const use = page.getByRole('button', { name: en['placement.use'] });
  await expect(use).toBeInViewport({ ratio: 1 });
  await expect.poll(() => voice.trackState()).toBe('ended');
  await use.click();
  await expect(home(page).startButton).toBeFocused();
  const result = await page.evaluate(({ settings, history }) => ({
    settings: JSON.parse(localStorage.getItem(settings) ?? 'null').settings,
    history: history.map((key) => localStorage.getItem(key)),
  }), { settings: STORAGE_KEY, history: [STATS_KEY, ADAPTIVE_KEY, FUNCTIONAL_KEY] });
  expect(result.settings).toMatchObject({ onboarded: true, tolerance: 15, measuredRange: { low: 52, high: 70 } });
  expect(result.history).toEqual([null, null, null]);
});

test('denied measurement offers Choose a voice and hand entry', async ({ page, seed, voice }) => {
  await seed({ settings: { onboarded: false, voiceSet: false } });
  await page.goto('/');
  await openVoiceStep(page);
  await voice.deny();
  await page.getByRole('button', { name: en['onboarding.measure'] }).click();
  await expect(page.getByRole('alert')).toHaveText(en['sing.micDenied']);
  await page.getByRole('button', { name: en['onboarding.chooseVoice'] }).click();
  await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeFocused();
  await page.getByRole('button', { name: en['onboarding.measure'] }).click();
  await page.getByRole('button', { name: en['onboarding.setRange'] }).click();
  const sheet = page.getByRole('dialog', { name: en['voice.mine'] });
  await sheet.getByRole('button', { name: en['common.done'] }).click();
  await expect(page.getByRole('checkbox', { name: new RegExp(en['voice.mine']) })).toBeChecked();
});

test('the voice choices fit and the range check has reachable controls @layout', async ({ page, seed }) => {
  await seed({ settings: { onboarded: false, voiceSet: false } });
  await page.goto('/');
  await openVoiceStep(page);
  await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeVisible();
  for (const voice of VOICES) {
    const box = await voiceCard(page, voice).boundingBox();
    if (!box) throw new Error('The voice control has no bounds');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  await page.getByRole('button', { name: en['onboarding.measure'] }).click();
  await expect(page.getByRole('heading', { name: en['onboarding.low'] })).toBeInViewport();
  await expect(page.getByRole('progressbar', { name: en['sing.noteHeld'] })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});
