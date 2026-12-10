import type { Locator } from '@playwright/test';
import { midiToFrequency } from '../src/audio/midi';
import { noteName } from '../src/i18n/format';
import { EXPERIENCES } from '../src/logic/levels';
import { test, expect, type Page } from './fixtures';
import { en, templatePattern } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

/** Off any semitone by a quarter tone: never a hit (see singing.spec.ts). */
const OFF_PITCH = 61.5;

/** The element at the centre of `locator` is the locator itself or inside it: nothing covers it. */
async function expectNotCovered(locator: Locator): Promise<void> {
  const onTop = await locator.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit !== null && el.contains(hit);
  });
  expect(onTop, 'covered by another element').toBe(true);
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, 'document wider than the viewport').toBeLessThanOrEqual(innerWidth);
}

test.describe('narrow phone (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('home, header with the streak, exercises and sheets fit the width', async ({ page, seed }) => {
    const now = new Date();
    await seed({
      settings: { practice: 'choose' },
      stats: [{ practice: 'choose', intervalId: 'M3', correct: true, date: now }],
      features: { degrees: true },
    });
    await page.goto('/');
    const h = home(page);
    await expect(page.getByRole('img', { name: /streak/ })).toBeVisible();
    for (const label of [en['stats.open'], en['themes.open'], en['app.settings']]) {
      await expect(h.headerButton(label)).toBeInViewport({ ratio: 1 });
    }
    // Below 400 px with the streak shown, the wordmark is visually hidden (still read by screen readers).
    // The name is rendered twice: the styled "B" + "ears" (hidden from screen readers) and the plain one.
    const wordmark = await h.header.getByText(en['app.name'], { exact: true }).all();
    expect(wordmark).toHaveLength(2);
    for (const part of wordmark) expect((await part.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);

    for (const label of [en['pager.tuner'], en['pager.train'], en['pager.piano'], en['pager.degrees']]) {
      await h.tab(label).click();
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      await expectNoHorizontalOverflow(page);
    }

    for (const [button, title] of [
      [en['stats.open'], en['stats.title']],
      [en['themes.open'], en['themes.title']],
      [en['app.settings'], en['settings.title']],
    ] as const) {
      await h.headerButton(button).click();
      const sheet = page.getByRole('dialog', { name: title });
      await expect(sheet).toBeVisible();
      const box = await sheet.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 320, `${title} sheet fits`).toBe(true);
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
    }

    await h.tab(en['pager.train']).click();
    await h.start();
    await expectNoHorizontalOverflow(page);
    await page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first().click();
    await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeInViewport();
    await expectNoHorizontalOverflow(page);
  });

  test('a singing round fits the width', async ({ page, seed, voice }) => {
    // Unguided: all three hints, each with its visible label, share the row with the stars.
    await seed({ settings: { practice: 'sing', singGuide: false } });
    await page.goto('/');
    await home(page).start();
    const round = singRound(page, voice);
    await expect(round.record).toBeInViewport();
    for (const key of ['sing.aidScale', 'sing.aidGuide', 'sing.aidTarget'] as const) {
      await expect(page.getByRole('button', { name: en[key] })).toBeInViewport({ ratio: 1 });
    }
    await expectNoHorizontalOverflow(page);
    await round.attempt(OFF_PITCH);
    await expect(round.strip).toBeVisible();
    await expect(round.record).toBeInViewport();
    await expectNoHorizontalOverflow(page);
  });
});

test.describe('short landscape after an answer @landscape', () => {
  test('listening: "Next" is visible without scrolling once answered', async ({ page, seed }) => {
    await seed({ settings: { practice: 'choose', level: 2 } });
    await page.goto('/');
    await home(page).start();
    await page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first().click();
    await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeInViewport();
  });

  test('singing: after a miss the record button, after a hit "Next" are visible', async ({ page, seed, voice }) => {
    await seed({ settings: { practice: 'sing' } });
    await page.goto('/');
    await home(page).start();
    const round = singRound(page, voice);
    await round.attempt(OFF_PITCH);
    await expect(round.record).toBeInViewport();
    // Regression (#60): Compare sat under the sticky record bar.
    await expect(round.compare).toBeInViewport({ ratio: 1 });
    await expectNotCovered(round.compare);
    const { target } = await round.readStrip();
    await round.attempt(target);
    await expect(round.next).toBeInViewport();
  });

  test('range check: the hold ring is in view and covers neither the title nor the note', async ({ page, seed, voice }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await page.getByRole('button', { name: en['onboarding.measure'] }).click();
    const title = page.getByRole('heading', { name: en['onboarding.low'] });
    const ring = page.getByRole('progressbar', { name: en['sing.noteHeld'] });
    await expect(title).toBeVisible();
    await expect(ring).toBeInViewport({ ratio: 1 });
    const [titleBox, ringBox] = await Promise.all([title.boundingBox(), ring.boundingBox()]);
    expect(titleBox && ringBox && titleBox.y + titleBox.height <= ringBox.y, 'ring overlaps the title').toBe(true);
    await voice.sing(midiToFrequency(48));
    const next = page.getByRole('button', { name: en['onboarding.next'] });
    await expect(next).toBeInViewport();
    await voice.silence();
    await expectNotCovered(page.getByText(noteName(48, 'en'), { exact: true }));
    await expectNotCovered(next);
  });

  test('singing: the hold ring stays in view around the stop button', async ({ page, seed, voice }) => {
    await seed({ settings: { practice: 'sing' } });
    await page.goto('/');
    await home(page).start();
    const round = singRound(page, voice);
    await round.record.click();
    await expect(round.holdRing).toBeInViewport({ ratio: 1 });
    await expectNotCovered(round.stop);
    await round.stop.click();
  });

  test('onboarding: the level answers are visible without scrolling', async ({ page, seed }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await page.getByRole('button', { name: en['onboarding.next'] }).click();
    for (const key of EXPERIENCES) {
      await expect(page.getByRole('button', { name: en[`experience.${key}`] })).toBeInViewport();
    }
  });

  test('piano: the whole keyboard is visible without scrolling', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    await home(page).tab(en['pager.piano']).click();
    // Regression: the panel scrolled by 12 px and cut the bottom of the keys.
    await expect(home(page).piano.getByRole('group', { name: en['piano.keyboard'] })).toBeInViewport({ ratio: 1 });
  });

  test('no home page scrolls vertically, with or without the last-question chip', async ({ page, seed }) => {
    await seed({ settings: { practice: 'choose' }, features: { degrees: true } });
    await page.goto('/');
    const h = home(page);
    const check = async () => {
      for (const label of [en['pager.tuner'], en['pager.train'], en['pager.piano'], en['pager.degrees']]) {
        await h.tab(label).click();
        await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
        const overflow = await h.panel(label).evaluate((el) => el.scrollHeight - el.clientHeight);
        expect(overflow, `${label} page scrolls vertically`).toBeLessThanOrEqual(0);
      }
    };
    await check();
    await h.start();
    await page.getByRole('button', { name: en['exercise.home'], exact: true }).click();
    await expect(h.piano.getByRole('button', { name: templatePattern('piano.replayLast') })).toBeAttached();
    await check();
  });
});
