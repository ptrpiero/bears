import { midiToFrequency } from '../src/audio/midi';
import { createT, type Language } from '../src/i18n/translations';
import { intervalsForLevel, intervalsForSingLevel } from '../src/logic/levels';
import { DIRECTIONS } from '../src/logic/modes';
import { masteryWindow } from '../src/logic/mastery';
import type { Attempt } from '../src/logic/stats';
import { test, expect, type Page } from './fixtures';
import { expectNotCovered, OFF_PITCH, parseKeyStrip, SING_MS, templatePattern } from './helpers';

/**
 * The interval exercises' level-up offer (`SuggestionBanner`, shared with Degrees) in short landscape on phones: it
 * makes the screen taller, and the main action (Next, the answers) must stay in view and uncovered, in English and in
 * the two languages whose texts are longest.
 */

const LANGUAGES: readonly Language[] = ['en', 'fr', 'de'];

test.use({ reducedMotion: 'reduce' });

async function expectInView(page: Page, controls: ReturnType<Page['locator']>[]): Promise<void> {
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
  expect(scrollHeight, 'the page scrolls').toBeLessThanOrEqual(innerHeight);
}

for (const language of LANGUAGES) {
  const tl = createT(language);
  const offer = (page: Page) => page.getByRole('status');
  const accept = (page: Page) => offer(page).getByRole('button', { name: tl('exercise.suggestionAccept', { n: 2 }) });
  const stay = (page: Page) => offer(page).getByRole('button', { name: tl('exercise.suggestionDismiss') });
  const next = (page: Page) => page.getByRole('button', { name: tl('exercise.next') });

  test.describe(`level offer in short landscape (${language}) @landscape`, () => {
    test('listening: Next stays in view and the offer and answers are reachable', async ({ page, seed }) => {
      const ids = intervalsForLevel(1);
      const stats = Array.from({ length: masteryWindow('choose', ids.length) }, (_, i): Attempt => ({
        practice: 'choose', level: 1, intervalId: ids[i % ids.length]!, direction: DIRECTIONS[i % DIRECTIONS.length]!,
        correct: true, date: new Date(),
      }));
      await seed({ settings: { practice: 'choose', level: 1, mode: 'mixed', language }, stats });
      await page.goto('/');
      await page.getByRole('tabpanel', { name: tl('pager.train') }).getByRole('button', { name: tl('start.begin') }).click();
      const answers = page.getByRole('group', { name: tl('answers.group') })
        .or(page.getByRole('group', { name: tl('answers.compare') })).getByRole('button');
      await answers.first().click();
      await expect(offer(page)).toBeVisible();
      await expectInView(page, [next(page), accept(page), stay(page), ...(await answers.all())]);
    });

    test('singing: Next stays in view and the offer buttons are reachable', async ({ page, seed, voice }) => {
      const ids = intervalsForSingLevel(1);
      const stats = Array.from({ length: masteryWindow('sing', ids.length) }, (_, i): Attempt => ({
        practice: 'sing', level: 1, intervalId: ids[i % ids.length]!, direction: 'ascending', points: 3, date: new Date(),
      }));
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
      await expect(strip).toBeHidden();
      await expectInView(page, [next(page), accept(page), stay(page),
        page.getByRole('button', { name: tl('sing.retry') }),
        page.getByRole('button', { name: tl('sing.compare') }),
      ]);
    });
  });
}
