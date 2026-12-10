import { midiToFrequency } from '../src/audio/midi';
import { createT, type Language } from '../src/i18n/translations';
import { intervalsForLevel, intervalsForSingLevel } from '../src/logic/levels';
import { DIRECTIONS } from '../src/logic/modes';
import { MASTERY_RULES, minPerDirection } from '../src/logic/mastery';
import type { Attempt } from '../src/logic/stats';
import { test, expect, type Page } from './fixtures';
import { expectNotCovered, parseKeyStrip, SING_MS, templatePattern } from './helpers';

/**
 * The interval exercises' level-up offer (`SuggestionBanner`, shared with Degrees) in short landscape at 667x375: it
 * makes the screen taller, and the main action (Next, the answers) must stay in view and uncovered, in English and in
 * the two languages whose texts are longest.
 */

/** Off any semitone by a quarter tone: never a hit (see singing.spec.ts). */
const OFF_PITCH = 61.5;
const LANGUAGES: readonly Language[] = ['en', 'fr', 'de'];

test.use({ viewport: { width: 667, height: 375 } });

/** Two days of results: `count` of each, so the day rule of the mastery is met. */
function daysOf(make: (date: Date) => Attempt, count: number): Attempt[] {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return Array.from({ length: count }, (_, i) => make(i % 2 === 0 ? yesterday : new Date()));
}

async function expectInView(page: Page, controls: ReturnType<Page['locator']>[], { scrolls = false } = {}): Promise<void> {
  for (const control of controls) {
    await expect(control).toBeInViewport({ ratio: 1 });
    await expectNotCovered(control);
  }
  const { scrollHeight, scrollWidth, innerHeight, innerWidth } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, 'the page is wider than the screen').toBeLessThanOrEqual(innerWidth);
  if (!scrolls) expect(scrollHeight, 'the page scrolls').toBeLessThanOrEqual(innerHeight);
}

for (const language of LANGUAGES) {
  const tl = createT(language);
  const offer = (page: Page) => page.getByRole('status');
  const accept = (page: Page) => offer(page).getByRole('button', { name: tl('exercise.suggestionAccept', { n: 2 }) });
  const stay = (page: Page) => offer(page).getByRole('button', { name: tl('exercise.suggestionDismiss') });
  const next = (page: Page) => page.getByRole('button', { name: tl('exercise.next') });

  test.describe(`level offer in short landscape (${language})`, () => {
    test('listening: Next stays in view and the offer and answers are reachable', async ({ page, seed }) => {
      const perDirection = minPerDirection(MASTERY_RULES.choose, DIRECTIONS.length);
      const stats = intervalsForLevel(1).flatMap((intervalId) =>
        DIRECTIONS.flatMap((direction) =>
          daysOf((date): Attempt => ({ practice: 'choose', intervalId, direction, correct: true, date }), perDirection),
        ),
      );
      await seed({ settings: { practice: 'choose', level: 1, mode: 'mixed', language }, stats });
      await page.goto('/');
      await page.getByRole('tabpanel', { name: tl('pager.train') }).getByRole('button', { name: tl('start.begin') }).click();
      const answers = page.getByRole('group', { name: tl('answers.group') }).getByRole('button');
      await answers.first().click();
      await expect(offer(page)).toBeVisible();
      // The listening screen has no short-landscape grid: it scrolls, with Next sticky at the bottom. Next stays in view
      // and uncovered; the offer's buttons and the answers are uncovered once scrolled to.
      await expectInView(page, [next(page)], { scrolls: true });
      for (const control of [accept(page), stay(page), ...(await answers.all())]) {
        await control.scrollIntoViewIfNeeded();
        await expectNotCovered(control);
      }
    });

    test('singing: Next stays in view and the offer buttons are reachable', async ({ page, seed, voice }) => {
      const stats = intervalsForSingLevel(1).flatMap((intervalId) =>
        daysOf(
          (date): Attempt => ({ practice: 'sing', intervalId, direction: 'ascending', points: 3, date }),
          // A window of good rounds large enough that the 0-point round below keeps the level mastered.
          MASTERY_RULES.sing.minAttempts * 4,
        ),
      );
      await seed({ settings: { practice: 'sing', singLevel: 1, voices: ['S'], language }, stats });
      await page.goto('/');
      await page.getByRole('tabpanel', { name: tl('pager.train') }).getByRole('button', { name: tl('start.begin') }).click();
      const record = page.getByRole('button', { name: tl('sing.record'), exact: true });
      const stop = page.getByRole('button', { name: tl('sing.stop'), exact: true });
      const attempt = async (midi: number) => {
        await record.click();
        await expect(stop).toBeVisible();
        await voice.sing(midiToFrequency(midi));
        await page.waitForTimeout(SING_MS);
        await voice.silence();
        await expect(stop).toHaveCount(0);
      };
      // A miss reveals the target, which then ends the round with a hit.
      await attempt(OFF_PITCH);
      const strip = page.getByRole('img', { name: templatePattern('sing.keys', false, language) });
      const { target } = parseKeyStrip((await strip.getAttribute('aria-label')) ?? '', language);
      await attempt(target);
      await expect(offer(page)).toBeVisible();
      // The singing screen scrolls too (its record bar and Next are sticky): the main action stays in view.
      await expectInView(page, [next(page)], { scrolls: true });
      for (const control of [accept(page), stay(page)]) {
        await control.scrollIntoViewIfNeeded();
        await expectNotCovered(control);
      }
    });
  });
}
