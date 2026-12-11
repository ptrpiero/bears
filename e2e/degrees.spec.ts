import { DEFAULT_SETTINGS, NOTE_DURATION_MAX } from '../src/logic/settings';
import {
  FUNCTIONAL_LEVELS,
  isDiatonic,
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

/** The smallest key, each way (designer §10.4). */
const MIN_KEY = 44;

/** Whether a degree id is altered (`b3`, `#4`): its key sits on the top row. */
const isAltered = (degree: Parameters<typeof isDiatonic>[0]) => !isDiatonic(degree);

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
async function expectRoundFits(page: Page, level: 3 | 6 | 7 | 8 = 3): Promise<void> {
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
      for (const key of await degreesExercise(page).keys.all()) expect((await key.boundingBox())?.height).toBeGreaterThanOrEqual(MIN_KEY);
    });

    for (const level of [7, 8] as const) {
      test(`level ${level}: the ${FUNCTIONAL_LEVELS[level].degrees.length} chromatic keys in two rows, the card, Skip and Next fit in a wide face`, async ({ page, seed }) => {
        await seed({ features: { degrees: true }, functional: { level } });
        await page.goto('/');
        await (await openDegrees(page)).start.click();
        // The widest face of this container (see the offer test below): the runners' and many phones' system font is wider than the default here.
        await page.evaluate(() => {
          document.body.style.fontFamily = '"DejaVu Sans", system-ui, sans-serif';
        });
        await expectTwoRows(page, level);
        await expectRoundFits(page, level);
        await expectNoVerticalScroll(page);
        const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        expect(noOverflow, 'the page is wider than the screen').toBe(true);
        for (const key of await degreesExercise(page).keys.all()) expect((await key.boundingBox())?.height).toBeGreaterThanOrEqual(MIN_KEY);
      });
    }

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

/**
 * The keys of a two-row level: pitch order in the DOM, none overlapping another; above 348 px the altered ones on a row
 * above the others, each between its neighbours (its centre between those of the nearest plain keys below and above
 * it in pitch). Below 348 px the row wraps to rows of four in pitch order (no top row): the n-th key on row n / 4.
 */
async function expectTwoRows(page: Page, level: 6 | 7 | 8): Promise<void> {
  const ex = degreesExercise(page);
  const { degrees } = FUNCTIONAL_LEVELS[level];
  await expect(ex.keys).toHaveCount(degrees.length);
  expect(await ex.keys.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))).toEqual(degrees.map((degree) => degreeName(degree)));
  const boxes = await Promise.all((await ex.keys.all()).map((key) => key.boundingBox()));
  const rows = degrees.map((degree, i) => ({ degree, box: boxes[i]! }));
  const wrapped = (page.viewportSize()?.width ?? Infinity) < 348;
  if (!wrapped) {
    const plain = rows.filter(({ degree }) => !isAltered(degree));
    const centre = ({ box }: (typeof rows)[number]) => box.x + box.width / 2;
    for (const [i, top] of rows.entries()) {
      if (!isAltered(top.degree)) continue;
      for (const other of plain) expect(top.box.y + top.box.height, `${top.degree} above ${other.degree}`).toBeLessThanOrEqual(other.box.y + 0.5);
      const lower = rows.slice(0, i).reverse().find(({ degree }) => !isAltered(degree));
      const upper = rows.slice(i + 1).find(({ degree }) => !isAltered(degree));
      if (lower) expect(centre(top), `${top.degree} right of ${lower.degree}`).toBeGreaterThan(centre(lower));
      if (upper) expect(centre(top), `${top.degree} left of ${upper.degree}`).toBeLessThan(centre(upper));
    }
  } else {
    const rowTops = [...new Set(rows.map(({ box }) => Math.round(box.y)))].sort((a, b) => a - b);
    expect(rows.map(({ box }) => rowTops.indexOf(Math.round(box.y))), 'rows of four in pitch order').toEqual(rows.map((_, i) => Math.floor(i / 4)));
  }
  for (const [i, a] of rows.entries()) {
    for (const b of rows.slice(i + 1)) {
      const apart = a.box.x + a.box.width <= b.box.x + 0.5 || b.box.x + b.box.width <= a.box.x + 0.5 || a.box.y + a.box.height <= b.box.y + 0.5 || b.box.y + b.box.height <= a.box.y + 0.5;
      expect(apart, `${a.degree} and ${b.degree} overlap`).toBe(true);
    }
  }
}

for (const level of [6, 7, 8] as const) {
  test(`level ${level} on a 320 px portrait screen: ${FUNCTIONAL_LEVELS[level].degrees.length} keys in rows of four, at least 44 px each way, in view and not covered`, async ({
    page,
    seed,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await seed({ features: { degrees: true }, functional: { level } });
    await page.goto('/');
    await (await openDegrees(page)).start.click();
    const ex = degreesExercise(page);
    await expectTwoRows(page, level);
    for (const key of await ex.keys.all()) {
      await expect(key).toBeInViewport({ ratio: 1 });
      await expectNotCovered(key);
      const box = await key.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(MIN_KEY);
      expect(box?.width).toBeGreaterThanOrEqual(MIN_KEY);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, 'horizontal overflow').toBe(false);
  });
}

test('level 6 at the phone width: the keys are at least 44 px each way', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 6 } });
  await page.goto('/');
  await (await openDegrees(page)).start.click();
  await expectTwoRows(page, 6);
  for (const key of await degreesExercise(page).keys.all()) {
    const box = await key.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(MIN_KEY);
    expect(box?.width).toBeGreaterThanOrEqual(MIN_KEY);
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

test.describe('Degrees chromatic levels @layout', () => {
  for (const level of [7, 8] as const) {
    test(`level ${level}: the altered keys between their neighbours on a top row, every key at least 44 px each way, in view and not covered`, async ({
      page,
      seed,
    }) => {
      await seed({ features: { degrees: true }, functional: { level } });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      const ex = degreesExercise(page);
      await expectTwoRows(page, level);
      for (const key of await ex.keys.all()) {
        await expect(key).toBeInViewport({ ratio: 1 });
        await expectNotCovered(key);
        const box = await key.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(MIN_KEY);
        expect(box?.width).toBeGreaterThanOrEqual(MIN_KEY);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, 'horizontal overflow').toBe(false);
    });
  }
});

/**
 * In the page: how `char` draws in the font stack of `el`, on a canvas: whether it leaves ink, and whether that ink is
 * the hollow box of a missing glyph (a font's notdef, Firefox's hex box), whose four outer edges are all inked. A ♭ has
 * a full stem on one side only and a ♯ no full edge, so a real glyph is never a box.
 */
function drawGlyph(el: Element, char: string): { ink: boolean; box: boolean } {
  const style = getComputedStyle(el);
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('No 2D canvas');
  g.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
  g.textBaseline = 'middle';
  g.fillText(char, size / 2, size);
  const { data, width, height } = g.getImageData(0, 0, canvas.width, canvas.height);
  const inked = (x: number, y: number) => (data[(y * width + x) * 4 + 3] ?? 0) > 127;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!inked(x, y)) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
  }
  if (right < 0) return { ink: false, box: false };
  const share = (cells: boolean[]) => cells.filter(Boolean).length / cells.length;
  const row = (y: number) => share(Array.from({ length: right - left + 1 }, (_, i) => inked(left + i, y)));
  const column = (x: number) => share(Array.from({ length: bottom - top + 1 }, (_, i) => inked(x, top + i)));
  // An edge is drawn when one of its two outer lines (anti-aliasing) is mostly inked.
  const edge = (cover: (i: number) => number, a: number, b: number) => Math.max(cover(a), cover(b)) > 0.7;
  return { ink: true, box: edge(row, top, top + 1) && edge(row, bottom, bottom - 1) && edge(column, left, left + 1) && edge(column, right, right - 1) };
}

test('the ♭ and ♯ of the chromatic keys render as real glyphs, inside their keys @engines', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 8 } });
  await page.goto('/');
  await (await openDegrees(page)).start.click();
  const ex = degreesExercise(page);
  await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[8].degrees.length);
  // The canvas draws with whatever fonts are loaded: wait for the self-hosted face, or the glyph may come from a fallback.
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const degree of FUNCTIONAL_LEVELS[8].degrees.filter(isAltered)) {
    const key = ex.key(degree);
    const symbol = degreeSymbol(degree);
    await expect(key).toHaveText(symbol);
    const label = key.getByText(symbol, { exact: true });
    expect(await label.evaluate(drawGlyph, symbol.charAt(0)), `${symbol}: its accidental`).toEqual({ ink: true, box: false });
    // The symbol fits its key: no glyph wider than the 44 px key.
    const [labelBox, keyBox] = await Promise.all([label.boundingBox(), key.boundingBox()]);
    expect(labelBox!.x, `${symbol} inside its key`).toBeGreaterThanOrEqual(keyBox!.x);
    expect(labelBox!.x + labelBox!.width, `${symbol} inside its key`).toBeLessThanOrEqual(keyBox!.x + keyBox!.width);
  }
});
