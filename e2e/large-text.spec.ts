import type { Locator } from '@playwright/test';
import { createT, type Language } from '../src/core/i18n/translations';
import { MIDDLE_C } from '../src/core/music/logic/piano';
import { spokenNoteName } from '../src/core/i18n/format';
import { SESSION_LENGTHS } from '../src/core/settings/logic/settings';
import { SETUP_STEPS } from '../src/features/onboarding/app/onboardingFlow';
import { ARPEGGIO_LEVELS } from '../src/features/voice/logic/data';
import { test, expect } from './fixtures';
import { expectAtRest, en, expectNoHorizontalOverflow, templatePattern, waitForAppFont } from './helpers';
import { home } from './pages/home';
import { exerciseTile, openVoice } from './pages/voice';

/** The browser's own text size at 150%, a launch option of Chromium: these tests need a browser, and so a file, of their own. */
test.use({
  launchOptions: async ({ launchOptions }, use) => {
    await use({ ...launchOptions, args: [...(launchOptions.args ?? []), '--blink-settings=defaultFontSize=24'] });
  },
  viewport: { width: 390, height: 844 },
});

for (const language of ['en', 'it', 'de'] as Language[]) {
  test(`${language}: with larger text every session length stays on the screen, and ten marks become words`, async ({ page, seed }) => {
    const tl = createT(language);
    await seed({ settings: { language, sessionLength: 10, autoPlay: false } });
    await page.goto('/');
    await waitForAppFont(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('24px');
    const training = page.getByRole('tabpanel', { name: tl('pager.train') });
    const lengths = training.getByRole('radiogroup', { name: tl('start.length'), exact: true }).getByRole('radio');
    await expect(lengths).toHaveCount(SESSION_LENGTHS.length);
    for (const length of await lengths.all()) {
      const box = await length.locator('..').boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
    }
    await expectNoHorizontalOverflow(page);
    await training.getByRole('button', { name: tl('start.begin'), exact: true }).click();
    const position = page.getByRole('img', { name: tl('placement.ear.progress', { n: 1, total: 10 }) });
    await expect(position.getByText(tl('exercise.position', { n: 1, total: 10 }))).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test(`${language}: with larger text the setup keeps its step, Back, Skip and Next on the screen`, async ({ page, seed }) => {
    const tl = createT(language);
    await seed({ settings: { language, onboarded: false } });
    await page.goto('/');
    await waitForAppFont(page);
    const button = (key: 'onboarding.next' | 'onboarding.back' | 'onboarding.skip') => page.getByRole('button', { name: tl(key), exact: true });
    const inside = async (locator: Locator) => {
      const box = await locator.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
    };
    for (let n = 1; n <= SETUP_STEPS; n++) {
      const step = page.getByText(tl('onboarding.progress', { n, total: SETUP_STEPS }), { exact: true });
      await expect(step).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await inside(step);
      await inside(button('onboarding.skip'));
      if (n > 1) await inside(button('onboarding.back'));
      if (n < SETUP_STEPS) {
        await inside(button('onboarding.next'));
        await button('onboarding.next').click();
      }
    }
  });
}

test('with larger text the keys stay under a finger that slides over them', async ({ page, seed }) => {
  // Narrow enough for a pair to take more lines than a note, tall enough for all of the keys to show.
  await page.setViewportSize({ width: 320, height: 844 });
  await seed();
  await page.goto('/');
  await waitForAppFont(page);
  const piano = home(page).piano;
  await home(page).tab(en['pager.piano']).click();
  const key = (midi: number) => piano.getByRole('button', { name: spokenNoteName(midi, 'en'), exact: true });
  await expect(key(MIDDLE_C)).toBeInViewport({ ratio: 0.99 });
  await expectAtRest(piano);
  const top = async () => (await key(MIDDLE_C).boundingBox())?.y ?? NaN;
  const atRest = await top();
  const enter = async (midi: number) => {
    const box = await key(midi).boundingBox();
    if (!box) throw new Error('Not on screen');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8);
  };
  await enter(MIDDLE_C);
  await page.mouse.down();
  await enter(MIDDLE_C + 2);
  await expect(key(MIDDLE_C + 2)).toHaveClass(/(^|\s)bg-accent(\s|$)/);
  const withPair = await top();
  expect(withPair).toBeGreaterThan(atRest);
  // One note, then two, then one: the card stays as tall as the tallest of them.
  for (const midi of [64, 65, 64, 62]) {
    await enter(midi);
    await expect(key(midi)).toHaveClass(/(^|\s)bg-accent(\s|$)/);
    expect(await top()).toBe(withPair);
  }
  await page.mouse.up();
  await expect(piano.getByRole('status')).toHaveText('');
  expect(await top()).toBe(atRest);
});

test('with larger text the last question chip keeps its words, except on a phone', async ({ page, seed }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await seed({ settings: { practice: 'choose' } });
  await page.goto('/');
  const h = home(page);
  await h.start();
  await page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first().click();
  await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).click();
  await h.tab(en['pager.piano']).click();
  const words = h.piano.getByText(en['piano.lastQuestion'], { exact: true });
  await expect(words).toBeVisible();
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(words).toBeHidden();
});

for (const [width, height] of [[320, 568], [568, 320]] as const) {
  test(`with larger text the levels of Arpeggios open on the one in use and can all be reached at ${width}x${height}`, async ({ page, seed }) => {
    const tl = createT('de');
    await page.setViewportSize({ width, height });
    await seed({
      settings: { language: 'de', measuredRange: { low: 50, high: 58 } },
      voice: { rangeAnswered: true, arpeggio: { current: 'minorSecond', successDays: [], stayedOn: null } },
    });
    await page.goto('/');
    await waitForAppFont(page);
    await openVoice(page, 'de');
    await exerciseTile(page, tl('voice.arpeggio.title')).click();
    const level = (n: number, mode: 'major' | 'minor') => page.getByRole('button', { name: tl('voice.level.name', { n, name: tl(`functional.mode.${mode}`) }) });
    await level(6, 'minor').click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.locator('[aria-current]')).toBeInViewport({ ratio: 0.9 });
    const levels = await sheet.getByRole('button', { name: templatePattern('voice.level.name', false, 'de') }).all();
    expect(levels).toHaveLength(ARPEGGIO_LEVELS.length);
    for (const option of levels) {
      await option.scrollIntoViewIfNeeded();
      expect(await option.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    }
    await expect(sheet.getByRole('button', { name: tl('common.close') })).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalOverflow(page);
  });
}

// Where larger text leaves little height the logo makes room for Next. On the smallest phone the voice step scrolls.
for (const language of ['en', 'pt', 'de'] as Language[]) {
  for (const [width, height, voice] of [[390, 844, true], [844, 390, true], [667, 375, true], [320, 568, false]] as const) {
    test(`${language}: with larger text the setup shows Next without scrolling at ${width}x${height}`, async ({ page, seed }) => {
      const tl = createT(language);
      await page.setViewportSize({ width, height });
      await seed({ settings: { language, onboarded: false } });
      await page.goto('/');
      await waitForAppFont(page);
      const next = page.getByRole('button', { name: tl('onboarding.next'), exact: true });
      await expect(next).toBeInViewport({ ratio: 1 });
      await next.click();
      await expect(page.getByRole('heading', { name: tl('onboarding.voice') })).toBeFocused();
      if (voice) await expect(next).toBeInViewport({ ratio: 1 });
      await expectNoHorizontalOverflow(page);
    });
  }
}
