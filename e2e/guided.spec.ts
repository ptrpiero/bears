import { createT, LANGUAGES, type Language } from '../src/core/i18n/translations';
import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { en, expectNoHorizontalOverflow, expectNotCovered, t, templatePattern, waitForAppFont } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';
import { home } from './pages/home';
import { announced, exerciseTile, openVoice, PHASE_TIMEOUT, says, stepTimeout, warmUpStep } from './pages/voice';
import { SESSION_LENGTHS } from '../src/core/settings/logic/settings';
import { VOICE_RANGES } from '../src/core/music/logic/voices';
import { TURNS } from '../src/features/voice/logic/flow';
import { holdNote } from '../src/features/voice/logic/notes';
import { midiToFrequency } from '../src/shared/audio/midi';

/**
 * The guided parts at the three sizes of the UX review (#24): the smallest phone, a common one and a phone turned sideways.
 * What must be tapped next is on screen and nothing covers it.
 */
async function expectReachable(...controls: Locator[]): Promise<void> {
  for (const control of controls) {
    await expect(control).toBeInViewport({ ratio: 1 });
    await expectNotCovered(control);
  }
}

const answers = (page: Page) => page.getByRole('group', { name: en['answers.group'] }).getByRole('button');

/** Start, and in Listen the length of the session, are whole and uncovered without scrolling, whatever is chosen above them. */
function startShows(languages: readonly Language[] = ['en', 'de']): void {
  for (const language of languages) {
    test(`${language}: Start shows in both domains and practices`, async ({ page, seed }) => {
      const tl = createT(language);
      await seed({ settings: { language } });
      await page.goto('/');
      await waitForAppFont(page);
      const training = page.getByRole('tabpanel', { name: tl('pager.train') });
      for (const domain of ['pager.intervals', 'pager.degrees'] as const) {
        await page.getByRole('radio', { name: tl(domain), exact: true }).locator('..').click();
        for (const practice of ['practice.choose', 'practice.sing'] as const) {
          await training.getByRole('radio', { name: tl(practice), exact: true }).locator('..').click();
          await expectReachable(training.getByRole('button', { name: tl('start.begin'), exact: true }));
          if (domain === 'pager.intervals' && practice === 'practice.choose') {
            const lengths = training.getByRole('radiogroup', { name: tl('start.length'), exact: true }).getByRole('radio');
            await expect(lengths).toHaveCount(SESSION_LENGTHS.length);
            for (const length of await lengths.all()) await expectReachable(length.locator('..'));
          }
          await expectNoHorizontalOverflow(page);
        }
      }
    });
  }
}

/** Voice as a new player finds it, from its tab to the ending of an exercise and of the warm-up. */
function voiceGuides(language: Language): void {
  const tl = createT(language);
  const note = holdNote(VOICE_RANGES.T);
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  /** The page is as wide as the screen, and these can be tapped now. */
  async function next(page: Page, ...names: string[]): Promise<void> {
    await expect(button(page, names[0]!)).toBeVisible(PHASE_TIMEOUT);
    await expectReachable(...names.map((name) => button(page, name)));
    await expectNoHorizontalOverflow(page);
  }
  async function open(page: Page): Promise<Locator> {
    await page.goto('/');
    await waitForAppFont(page);
    return openVoice(page, language);
  }

  test(`${language}, Voice: from the first tap to the end of Hold a note`, async ({ page, seed, voice }) => {
    test.slow();
    await seed({ settings: { language } });
    const panel = await open(page);
    await expectReachable(panel.getByRole('button', { name: tl('start.begin'), exact: true }));
    await exerciseTile(page, tl('voice.hold.title')).click();

    await page.getByRole('radio', { name: new RegExp(tl('voice.T.name')) }).locator('..').click();
    await next(page, tl('onboarding.next'));
    await button(page, tl('onboarding.next')).click();
    await next(page, tl('start.begin'));
    await button(page, tl('start.begin')).click();
    await next(page, tl('voice.pause'), tl('sing.skip'));

    // A semitone low: what to do about it.
    await expect(announced(page)).toHaveText(tl('voice.turn'), PHASE_TIMEOUT);
    await voice.sing(midiToFrequency(note - 1));
    await next(page, tl('sing.retry'), tl('sing.compareLabel'), tl('exercise.next'));
    await voice.silence();
    await button(page, tl('exercise.next')).click();
    // In tune: on to the next.
    await expect(announced(page)).toHaveText(tl('voice.turn'), PHASE_TIMEOUT);
    await voice.sing(midiToFrequency(note));
    await next(page, tl('exercise.next'), tl('voice.again'));
    await voice.silence();
    await button(page, tl('exercise.next')).click();
    for (let turn = 3; turn <= TURNS; turn++) await button(page, tl('sing.skip')).click();
    await expect(page.getByRole('heading', { name: tl('voice.finished') })).toBeFocused();
    await next(page, tl('common.done'), tl('voice.again'));
  });

  test(`${language}, Voice: the warm-up, from Start to what comes after it`, async ({ page, seed, voice }) => {
    // Its clock is real: an ending needs a finished step, and the first one takes half a minute.
    test.setTimeout(warmUpStep('breathe').ms + 60_000);
    await seed({ settings: { language, voices: ['T'], voiceSet: true }, voice: { rangeAnswered: true } });
    await (await open(page)).getByRole('button', { name: tl('start.begin'), exact: true }).click();
    await next(page, tl('voice.pause'), tl('sing.skip'));
    await expect(page.getByRole('heading', { name: tl('voice.warmUp.hum'), exact: true })).toBeVisible(stepTimeout('breathe'));
    // The hint goes once the voice was heard for long enough to count.
    await expect(says(page, tl('voice.takeTime'))).toBeVisible();
    await voice.sing(midiToFrequency(note));
    await expect(says(page, tl('voice.turn'))).toBeVisible();
    await next(page, tl('voice.pause'), tl('sing.skip'));
    await button(page, tl('voice.pause')).click();
    await next(page, tl('voice.resume'), tl('voice.warmUp.end'));
    await button(page, tl('voice.warmUp.end')).click();
    await expect(page.getByRole('heading', { name: tl('voice.warmUp.part') })).toBeFocused();
    await expect(page.getByText(tl.plural('app.dayStreak', 1))).toBeInViewport({ ratio: 1 });
    await next(page, tl('voice.hold.title'), tl('common.done'));

    // Back on the home, the exercise that comes next is the one to start.
    await button(page, tl('common.done')).click();
    await expectReachable(page.getByRole('region', { name: tl('voice.hold.title') }).getByRole('button', { name: tl('start.begin'), exact: true }));
    await expectNoHorizontalOverflow(page);
  });
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390]] as const) {
  test.describe(`guided practice at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

    startShows();
    voiceGuides('en');
    // The longest words.
    voiceGuides('de');

    test('a miss shows what to do next; a session of a chosen length ends in its recap', async ({ page, seed }) => {
      await seed({ settings: { level: 1, autoPlay: false } });
      await page.goto('/');
      const length = 10;
      const choice = page.getByRole('radio', { name: t('start.length.questions', { n: length }), exact: true });
      await choice.locator('..').click();
      await expect(choice).toBeChecked();
      await home(page).start();
      const next = page.getByRole('button', { name: en['exercise.next'] });
      let misses = 0;
      for (let n = 1; n <= length; n++) {
        await expect(page.getByRole('img', { name: t('placement.ear.progress', { n, total: length }) })).toBeVisible();
        await answers(page).first().click();
        await expectReachable(next);
        const retry = page.getByRole('button', { name: new RegExp(`^${en['sing.retry']}`) });
        if (await retry.isVisible()) {
          misses++;
          await expectReachable(retry, page.getByRole('button', { name: templatePattern('exercise.comparePair', true) }));
        }
        await expectNoHorizontalOverflow(page);
        await next.click();
      }
      expect(misses).toBeGreaterThan(0);
      await expect(page.getByRole('heading', { name: en['set.title'] })).toBeFocused();
      await expectReachable(page.getByRole('button', { name: en['set.again'] }));
    });

    test('level 8 with full names: every answer can be reached and tapped', async ({ page, seed }) => {
      await seed({ settings: { level: 8, intervalNames: 'full', autoPlay: false } });
      await page.goto('/');
      await home(page).start();
      await waitForAppFont(page);
      for (const answer of await answers(page).all()) {
        expect(await answer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        const box = await answer.boundingBox();
        expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
      }
      await answers(page).last().click();
      await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeFocused();
      await expectNoHorizontalOverflow(page);
    });

    test('a melody: Undo and Check are reachable, then the answer lines up with the target', async ({ page, seed }) => {
      await seed({ settings: { melodyCheck: true, autoPlay: false }, functional: { level: 3, melody: 2 } });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      const ex = degreesExercise(page);
      for (const degree of ['1', '2', '3']) await ex.key(degree).click();
      const check = page.getByRole('button', { name: en['functional.melody.check'] });
      await check.scrollIntoViewIfNeeded();
      await expectReachable(check);
      await ex.undo.scrollIntoViewIfNeeded();
      await expectReachable(ex.undo);
      await check.click();
      await expect(ex.feedback).toBeVisible();
      for (const slot of await ex.slots.all()) expect(await slot.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expectNoHorizontalOverflow(page);
    });

    for (const domain of ['intervals', 'degrees'] as const) {
      for (const language of LANGUAGES) {
        test(`${language}, ${domain}: a refused microphone leaves every way on in view`, async ({ page, seed, voice }) => {
          const tl = createT(language);
          await seed({ settings: { practice: 'sing', language, trainingDomain: domain }, functional: { practice: 'sing' } });
          await page.goto('/');
          await waitForAppFont(page);
          await voice.deny();
          await page.getByRole('tabpanel', { name: tl('pager.train') }).getByRole('button', { name: tl('start.begin'), exact: true }).click();
          await expect(page.getByRole('alert')).toHaveText(tl('sing.micDenied'));
          await expectReachable(
            ...(['sing.retry', 'sing.listenInstead', 'sing.hearAnswer', 'sing.skip'] as const).map((key) => page.getByRole('button', { name: tl(key), exact: true })),
          );
          await expectNoHorizontalOverflow(page);
        });
      }
    }
  });
}

test.describe('the smallest phone sideways, 568x320', () => {
  test.use({ viewport: { width: 568, height: 320 }, reducedMotion: 'reduce' });
  // French too: its chips take two rows, and Start went under the tab bar.
  startShows(['en', 'de', 'fr']);
});
