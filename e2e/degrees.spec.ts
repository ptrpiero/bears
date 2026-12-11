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
import { degreeName, degreeSymbol, en, escapeRegExp, expectNotCovered, spokenDegree, t } from './helpers';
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
  // The keys stay enabled to compare: the group says so.
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.compare']);
  for (const key of await ex.keys.all()) await expect(key).toBeEnabled();

  // The resolution button plays it again, lighting the same keys.
  await lit.clear();
  await ex.resolution.click();
  await expect.poll(lit.read).toEqual(litKeys);
  await expect(ex.lit).toHaveCount(0);

  // A key tapped after the answer plays that degree and its path, lighting its steps; no resolution is replayed.
  const tapped = FUNCTIONAL_LEVELS[1].degrees.at(-1) ?? '1';
  await lit.clear();
  await ex.key(tapped).click();
  await expect
    .poll(lit.read)
    .toEqual(resolutionDegrees('major', tapped).filter((degree) => FUNCTIONAL_LEVELS[1].degrees.includes(degree)).map(degreeSymbol));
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
async function expectRoundFits(page: Page, level: 3 | 6 = 3): Promise<void> {
  const ex = degreesExercise(page);
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[level].degrees.length);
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

/** Below this height the page may scroll while a level offer shows (see the offer test). */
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

    test('level 6: the eight keys in two rows, the card, Skip and Next all fit and are not covered', async ({ page, seed }) => {
      await seed({ features: { degrees: true }, functional: { level: 6 } });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      await expectRoundFits(page, 6);
      const noScroll = await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight);
      expect(noScroll, 'the page scrolls').toBe(true);
      for (const key of await degreesExercise(page).keys.all()) expect((await key.boundingBox())?.height).toBeGreaterThanOrEqual(44);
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
      // A wide face (the runners' and many phones' system font is wider than the default one here) wraps the banner to
      // more lines: the offer spans the screen's width so that the page still does not scroll. DejaVu Sans is the widest
      // face of this container; where it is missing the test just runs in the default one.
      await page.evaluate(() => {
        document.body.style.fontFamily = '"DejaVu Sans", system-ui, sans-serif';
      });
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
        // The smallest landscape (568x320, the header takes 68 px of it) in the widest face: the offer's rows outgrow the
        // screen and the page scrolls, as designer §9 allows for the offer; the controls stay reachable and the width stays.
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

/** The keys of the level-6 row: pitch order in the DOM, the flat ones on a row above the others. */
async function expectMinorRow(page: Page): Promise<void> {
  const ex = degreesExercise(page);
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[6].degrees.length);
  const boxes = await Promise.all((await ex.keys.all()).map((key) => key.boundingBox()));
  const rows = FUNCTIONAL_LEVELS[6].degrees.map((degree, i) => ({ degree, box: boxes[i]! }));
  const flat = rows.filter(({ degree }) => degree.startsWith('b'));
  const plain = rows.filter(({ degree }) => !degree.startsWith('b'));
  expect(flat.length + plain.length).toBe(8);
  // The flat keys sit above the bottom row, each between its neighbours (b7 between 5-or-6 side and 7), none overlapping a key.
  // Below 348 px the row wraps to rows of four in pitch order (no flat row), so only the no-overlap check below applies.
  const wrapped = (page.viewportSize()?.width ?? Infinity) < 348;
  if (!wrapped) for (const { box } of flat) for (const other of plain) expect(box.y + box.height).toBeLessThanOrEqual(other.box.y + 0.5);
  for (const [i, a] of rows.entries()) {
    for (const b of rows.slice(i + 1)) {
      const apart = a.box.x + a.box.width <= b.box.x + 0.5 || b.box.x + b.box.width <= a.box.x + 0.5 || a.box.y + a.box.height <= b.box.y + 0.5 || b.box.y + b.box.height <= a.box.y + 0.5;
      expect(apart, `${a.degree} and ${b.degree} overlap`).toBe(true);
    }
  }
}

test('level 6 on a 320 px portrait screen: eight keys at least 44 px tall, in view and not covered', async ({ page, seed }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await seed({ features: { degrees: true }, functional: { level: 6 } });
  await page.goto('/');
  await (await openDegrees(page)).start.click();
  const ex = degreesExercise(page);
  await expectMinorRow(page);
  for (const key of await ex.keys.all()) {
    await expect(key).toBeInViewport({ ratio: 1 });
    await expectNotCovered(key);
    const box = await key.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow, 'horizontal overflow').toBe(false);
});

test('level 6 at the phone width: the keys are at least 44 px each way', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 6 } });
  await page.goto('/');
  await (await openDegrees(page)).start.click();
  await expectMinorRow(page);
  for (const key of await degreesExercise(page).keys.all()) {
    const box = await key.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
});

test('a minor level 6 round on the real engine: badge, minor cadence and note, answer, ♭ feedback, statistics', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 6 } });
  await page.goto('/');
  const degrees = await openDegrees(page);
  await expect(degrees.chip(6)).toBeVisible();
  await degrees.start.click();
  const ex = degreesExercise(page);
  await expect(page.getByText(t('functional.levelBadge', { mode: en['functional.mode.minor'], level: t('level.n', { n: 6 }) }))).toBeVisible();
  await expect(ex.playing(en['functional.note'])).toBeVisible({ timeout: longestCadenceMs(DEFAULT_SETTINGS.timbre) + EXPECT_TIMEOUT_MS });
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[6].degrees.length);

  // The raised 7 for the answer: right only in one round of seven, and either way the feedback names the degree asked.
  await ex.key('7').click();
  const asked = await ex.answer();
  expect(FUNCTIONAL_LEVELS[6].degrees).toContain(asked);
  // The glyph is visible and hidden from screen readers, which get the degree in words once.
  await expect(ex.feedback).toContainText(t('functional.was', { degree: degreeSymbol(asked) }));
  // The live region carries the degree in words (the glyph and its hidden copy are covered by the component tests,
  // where the asked degree can be chosen: here it depends on the seed).
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: t('functional.was', { degree: spokenDegree(asked) }) }).first()).toBeAttached();
  if (asked !== '7') {
    await expect(ex.key(asked)).toHaveAccessibleName(degreeName(asked) + en['answers.correctSuffix']);
  }
  await expect(ex.next).toBeFocused();

  // The statistics keep the minor answer in its own card.
  await home(page).headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await expect(stats.getByText(t('stats.byDegreeMode', { mode: en['functional.mode.minor'] }))).toBeVisible();
  const row = t('stats.degreeValue', { degree: degreeName(asked), correct: asked === '7' ? 1 : 0, n: 1 });
  await expect(stats.getByRole('listitem', { name: new RegExp(`^${escapeRegExp(row)}$`) })).toBeVisible();
});
