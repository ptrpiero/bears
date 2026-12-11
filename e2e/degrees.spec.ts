import { DEFAULT_SETTINGS, NOTE_DURATION_MAX } from '../src/logic/settings';
import {
  FUNCTIONAL_LEVELS,
  longestCadenceMs,
  MASTERY_MIN_ANSWERS,
  MASTERY_WINDOW,
  resolutionDegrees,
  resolutionSpoken,
  rightAnswer,
} from '../src/test/functional';
import { test, expect, type Page } from './fixtures';
import { en, escapeRegExp, expectNotCovered, t } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';
import { home } from './pages/home';

/** Playwright's default `expect` timeout (the config does not change it). */
const EXPECT_TIMEOUT_MS = 5_000;

/**
 * Diagnostic for engines where the cadence's playing state never ends (Firefox on CI): records, test-side only, the
 * playback AudioContext's state changes, how its `resume()` settles and the latencies it reports.
 */
function recordAudioContext(): void {
  const log: string[] = [];
  (window as unknown as { audioLog: string[] }).audioLog = log;
  const Native = window.AudioContext;
  if (!Native) return;
  const start = performance.now();
  const at = () => `${Math.round(performance.now() - start)}ms`;
  window.AudioContext = class extends Native {
    constructor(options?: AudioContextOptions) {
      super(options);
      log.push(`${at()} new ${this.state} rate=${this.sampleRate} base=${this.baseLatency} output=${this.outputLatency}`);
      this.addEventListener('statechange', () => log.push(`${at()} state ${this.state} t=${this.currentTime.toFixed(2)}`));
    }
    override resume(): Promise<void> {
      log.push(`${at()} resume() from ${this.state}`);
      return super.resume().then(
        () => void log.push(`${at()} resume ok ${this.state} t=${this.currentTime.toFixed(2)} output=${this.outputLatency}`),
        (error: unknown) => {
          log.push(`${at()} resume failed ${String(error)}`);
          throw error;
        },
      );
    }
  };
}

test('a round on the real engine: cadence, note, answer, replay, statistics and next @engines', async ({ page, seed }) => {
  // The longest note: its playing state lasts long enough to be seen after the cadence's has ended.
  await seed({ settings: { noteDuration: NOTE_DURATION_MAX }, features: { degrees: true } });
  await page.addInitScript(recordAudioContext);
  await page.goto('/');
  const degrees = await openDegrees(page);
  await degrees.start.click();
  const ex = degreesExercise(page);
  const cadence = en['functional.cadence'];
  const note = en['functional.note'];

  // The engine plays the cadence, then (after the gap) the note: each button shows its part while it sounds.
  await expect(ex.playing(cadence)).toBeVisible();
  // The playing state shows from the tap; it ends once the engine has started (resume, output latency: slow on some
  // engines) and the cadence has sounded, so the wait is the cadence's real length on top of the default timeout.
  try {
    await expect(ex.playing(cadence)).toHaveCount(0, { timeout: longestCadenceMs(DEFAULT_SETTINGS.timbre) + EXPECT_TIMEOUT_MS });
  } catch (error) {
    const log = await page.evaluate(() => (window as unknown as { audioLog?: string[] }).audioLog ?? []);
    throw new Error(`The cadence's playing state did not end. AudioContext log:\n${log.join('\n')}`, { cause: error });
  }
  await expect(ex.playing(note)).toBeVisible();
  await expect(ex.note).toBeFocused();
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[1].degrees.length);

  const chosen = FUNCTIONAL_LEVELS[1].degrees[0] ?? '1';
  const lit = await ex.recordLit();
  await ex.key(chosen).click();
  const asked = await ex.answer();
  const degree = FUNCTIONAL_LEVELS[1].degrees.find((d) => d === asked);
  expect(degree, `${asked} is a degree of level 1`).toBeDefined();

  // The resolution plays by itself, right or wrong: the keys of its path light up in turn, the steps on degrees
  // outside the level as empty slots (not in the accessibility tree), then nothing stays lit.
  const path = resolutionDegrees('major', degree!);
  const litKeys = path.filter((degree) => FUNCTIONAL_LEVELS[1].degrees.includes(degree));
  await expect.poll(lit.read).toEqual(litKeys);
  await expect(ex.lit).toHaveCount(0);
  await expect(ex.resolution).toHaveAccessibleName(t('functional.resolution', { path: resolutionSpoken(path) }));
  if (asked === chosen) {
    await expect(ex.feedback).toHaveText(`${en['exercise.correct']} ${t('functional.was', { degree: asked })}`);
    await expect(ex.key(chosen)).toHaveAccessibleName(t('functional.degree', { degree: chosen }) + en['answers.correctSuffix']);
  } else {
    await expect(ex.feedback).toHaveText(
      `${en['exercise.wrong']} ${t('functional.was', { degree: asked })} ${t('functional.chosen', { degree: chosen })}`,
    );
    await expect(ex.key(chosen)).toHaveAccessibleName(t('functional.degree', { degree: chosen }) + en['answers.wrongSuffix']);
  }
  await expect(ex.next).toBeFocused();
  for (const key of await ex.keys.all()) await expect(key).toBeDisabled();

  // The resolution button plays it again, lighting the same keys.
  await lit.clear();
  await ex.resolution.click();
  await expect.poll(lit.read).toEqual(litKeys);
  await expect(ex.lit).toHaveCount(0);

  // A replay after the answer plays again and changes nothing.
  await ex.cadence.click();
  await expect(ex.playing(cadence)).toBeVisible();

  // Statistics open on Degrees during the exercise, with the degree asked counted once.
  await home(page).headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await expect(stats.getByRole('radio', { name: en['stats.section.degrees'] })).toBeChecked();
  const right = asked === chosen ? 1 : 0;
  const row = t('stats.degreeValue', { degree: t('functional.degree', { degree: asked }), correct: right, n: 1 });
  await expect(stats.getByRole('listitem', { name: new RegExp(`^${escapeRegExp(row)}$`) })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(stats).toBeHidden();

  await ex.next.click();
  await expect(ex.feedback).toHaveCount(0);
  await expect(ex.skip).toBeVisible();
  await expect(ex.keys.first()).toBeEnabled();

  await ex.home.click();
  await expect(home(page).tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
});

/** Every control of the round is fully in view and on top: Cadence, Note, every key and Skip, then Next. */
async function expectRoundFits(page: Page): Promise<void> {
  const ex = degreesExercise(page);
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[3].degrees.length);
  const controls = [ex.cadence, ex.note, ...(await ex.keys.all()), ex.skip];
  for (const control of controls) {
    await expect(control).toBeInViewport({ ratio: 1 });
    await expectNotCovered(control);
  }
  // The feedback area keeps its height: Next lands where Skip was.
  const skipBox = await ex.skip.boundingBox();
  await ex.keys.first().click();
  await expect(ex.feedback).toBeVisible();
  expect((await ex.next.boundingBox())?.y).toBeCloseTo(skipBox?.y ?? NaN, 0);
  for (const control of [ex.cadence, ex.note, ...(await ex.keys.all()), ex.feedback, ex.resolution, ex.next]) {
    await expect(control).toBeInViewport({ ratio: 1 });
    await expectNotCovered(control);
  }
}

test.describe('Degrees exercise layout @layout', () => {
  test('the play buttons, all seven keys and Skip / Next are in view and not covered', async ({ page, seed }) => {
    await seed({ features: { degrees: true }, functional: { level: 3 } });
    await page.goto('/');
    await (await openDegrees(page)).start.click();
    await expectRoundFits(page);
  });
});

/**
 * The page does not scroll vertically. Polled, since a control's entry animation (`rise`, `pop`) moves it for a moment;
 * on failure the message lists the elements that end below the screen.
 */
async function expectNoVerticalScroll(page: Page) {
  const overflow = () =>
    page.evaluate(() => {
      const { scrollHeight } = document.documentElement;
      if (scrollHeight <= window.innerHeight) return '';
      const below = [...document.querySelectorAll('body *')]
        .map((el) => ({ el, bottom: el.getBoundingClientRect().bottom }))
        .filter(({ bottom }) => bottom > window.innerHeight)
        .map(({ el, bottom }) => `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ends at ${bottom}`);
      return `scrollHeight ${scrollHeight} > ${window.innerHeight}: ${below.join('; ')}`;
    });
  await expect.poll(overflow, { message: 'the page scrolls' }).toBe('');
}

/** Below this height the level offer's column outgrows the screen (see the offer test). */
const MIN_HEIGHT_FOR_OFFER = 340;

// Two short phone heights: a phone turned sideways and an iPhone SE turned sideways (designer §9).
for (const viewport of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
]) {
  test.describe(`Degrees exercise, short landscape ${viewport.width}x${viewport.height} @landscape`, () => {
    test.use({ viewport });

    test('everything fits without scrolling: the card beside the keys, Skip / Next under them', async ({ page, seed }) => {
      await seed({ features: { degrees: true }, functional: { level: 3 } });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      const ex = degreesExercise(page);
      await expectRoundFits(page);
      await expectNoVerticalScroll(page);
      const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(noOverflow, 'the page is wider than the screen').toBe(true);
      // Two columns: the keys sit to the right of the question card.
      const note = await ex.note.boundingBox();
      const firstKey = await ex.keys.first().boundingBox();
      expect(note && firstKey && firstKey.x > note.x + note.width).toBe(true);
    });

    test('with the level-up offer and a wrong answer shown, the banner, the keys, the feedback, the resolution button and Next all stay in view and uncovered', async ({
      page,
      seed,
    }) => {
      // A full window of right answers per degree: one wrong answer keeps level 1 mastered, so the offer still shows.
      const level1 = FUNCTIONAL_LEVELS[1].degrees;
      const rounds = Math.max(MASTERY_WINDOW, Math.ceil(MASTERY_MIN_ANSWERS / level1.length));
      await seed({
        features: { degrees: true },
        functional: { answers: Array.from({ length: rounds }, () => level1.map((d) => rightAnswer(d))).flat() },
      });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      const ex = degreesExercise(page);
      // The worst case is a wrong answer, whose feedback has two lines: answer the first key until it is wrong (the
      // generator asks no degree more than twice in a row, so a few rounds are enough).
      const chosen = level1[0] ?? '1';
      for (let round = 0; ; round++) {
        expect(round, 'a wrong answer within a few rounds').toBeLessThan(MASTERY_WINDOW);
        await ex.key(chosen).click();
        if ((await ex.answer()) !== chosen) break;
        await ex.next.click();
        await expect(ex.feedback).toHaveCount(0);
      }
      await expect(ex.feedback).toContainText(t('functional.chosen', { degree: chosen }));
      const banner = page.getByRole('status');
      await expect(banner).toBeVisible();
      const accept = banner.getByRole('button', { name: t('exercise.suggestionAccept', { n: 2 }) });
      const stay = banner.getByRole('button', { name: en['exercise.suggestionDismiss'] });
      const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(noOverflow, 'the page is wider than the screen').toBe(true);
      if (viewport.height < MIN_HEIGHT_FOR_OFFER) {
        // The smallest landscape (568x320, the header takes 68 px of it): the offer's column outgrows the screen and the
        // page scrolls, as designer §9 allows for the offer; the controls stay reachable and the width stays.
        for (const control of [accept, stay, ex.next]) await control.scrollIntoViewIfNeeded();
        return;
      }
      const controls = [banner, accept, stay, ex.cadence, ex.note, ...(await ex.keys.all()), ex.feedback, ex.resolution, ex.next];
      for (const control of controls) {
        await expect(control).toBeInViewport({ ratio: 1 });
        await expectNotCovered(control);
      }
      await expectNoVerticalScroll(page);
    });
  });
}

test('level 4 plays wide-register notes and their resolution on the real engine', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 4 } });
  await page.goto('/');
  const degrees = await openDegrees(page);
  await expect(degrees.chip(4)).toBeVisible();
  await degrees.start.click();
  const ex = degreesExercise(page);
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[4].degrees.length);
  await expect(ex.playing(en['functional.note'])).toBeVisible({ timeout: longestCadenceMs(DEFAULT_SETTINGS.timbre) + EXPECT_TIMEOUT_MS });
  await ex.key('1').click();
  await expect(ex.feedback).toBeVisible();
  await expect(ex.next).toBeFocused();
});
