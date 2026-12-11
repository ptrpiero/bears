import { DEFAULT_SETTINGS } from '../src/logic/settings';
import { FUNCTIONAL_LEVELS, longestCadenceMs, MELODY_LEVELS } from '../src/test/functional';
import { test, expect, type Page } from './fixtures';
import { degreeSymbol, en, expectNotCovered, t } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';

/** Playwright's default `expect` timeout (the config does not change it). */
const EXPECT_TIMEOUT_MS = 5_000;

/** The smallest key, each way (designer §10.4). */
const MIN_KEY = 44;

/** Uses the widest face of this container (the runners' and many phones' system font is wider than the default here). */
async function useWideFont(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.body.style.fontFamily = '"DejaVu Sans", system-ui, sans-serif';
  });
}

/** The page neither scrolls vertically nor is wider than the screen. Polled: entry animations move controls for a moment. */
async function expectNoScroll(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => [document.documentElement.scrollHeight - window.innerHeight, document.documentElement.scrollWidth - window.innerWidth]))
    .toEqual([0, 0]);
}

test('a melody round on the real engine: the melody plays, the strip fills and undoes, and the answered melody replays key by key', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 3, melody: 2 } });
  await page.goto('/');
  const degrees = await openDegrees(page);
  await expect(degrees.melodyChip(2)).toBeVisible();
  await degrees.start.click();
  const ex = degreesExercise(page);
  await expect(page.getByRole('heading', { name: en['functional.melody.question'] })).toBeVisible();
  // The cadence, then the melody: its button shows the playing state, then the round waits for the answer.
  await expect(ex.playing(en['functional.melody'])).toBeVisible({ timeout: longestCadenceMs(DEFAULT_SETTINGS.timbre) + EXPECT_TIMEOUT_MS });
  await expect(ex.melody).toHaveAccessibleName(en['functional.melody'], { timeout: MELODY_LEVELS[2].notes * DEFAULT_SETTINGS.noteDuration * 1000 + EXPECT_TIMEOUT_MS });

  const notes = MELODY_LEVELS[2].notes;
  await expect(ex.slots).toHaveCount(notes);
  await expect(ex.undo).toBeDisabled();
  await ex.key('1').click();
  await expect(ex.slots.first()).toHaveText('1');
  await ex.undo.click();
  await expect(ex.slots.first()).toHaveText(en['functional.melody.empty']);

  const lit = await ex.recordLit();
  for (let i = 0; i < notes; i++) await ex.key('1').click();
  const melody = await ex.melodyAnswer();
  expect(melody).toHaveLength(notes);
  await expect(ex.undo).toBeDisabled();
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.compare']);
  // Each slot shows the 1 entered, marked right where the melody has a 1.
  for (const [i, degree] of melody.entries()) {
    await expect(ex.slots.nth(i)).toHaveText('1' + (degree === '1' ? en['answers.correctSuffix'] : en['answers.wrongSuffix']));
  }
  // The melody plays again with its keys lit in order (autoPlay), then nothing stays lit.
  await expect.poll(() => lit.read(), { timeout: notes * DEFAULT_SETTINGS.noteDuration * 1000 + EXPECT_TIMEOUT_MS }).toEqual(melody.map(degreeSymbol));
  await expect(ex.lit).toHaveCount(0);
  await expect(ex.melodyReplay).toBeVisible();
  await ex.next.click();
  await expect(ex.slots.first()).toHaveText(en['functional.melody.empty']);
});

// A phone turned sideways, a smaller one and an iPhone SE turned sideways (designer §9).
for (const viewport of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
]) {
  test.describe(`Degrees melody, short landscape ${viewport.width}x${viewport.height} @landscape`, () => {
    test.use({ viewport });

    // Level 3 (one row of keys) and level 8 (two rows, the tallest row) with three-note melodies, in the widest face.
    for (const level of [3, 8] as const) {
      test(`level ${level}: the strip, Undo, the degree row, the card and Skip / Next all fit before and after the answer`, async ({ page, seed }) => {
        await seed({ features: { degrees: true }, functional: { level, melody: 2 } });
        await page.goto('/');
        await (await openDegrees(page)).start.click();
        await useWideFont(page);
        const ex = degreesExercise(page);
        await expect(ex.keys).toHaveCount(FUNCTIONAL_LEVELS[level].degrees.length);
        await ex.key('1').click();
        const before = [ex.cadence, ex.melody, ...(await ex.slots.all()), ex.undo, ...(await ex.keys.all()), ex.skip];
        for (const control of before) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
        }
        for (const key of await ex.keys.all()) expect((await key.boundingBox())?.height).toBeGreaterThanOrEqual(MIN_KEY);
        await expectNoScroll(page);

        // The strip sits under the card, beside the keys.
        const strip = await ex.strip.boundingBox();
        const firstKey = await ex.keys.first().boundingBox();
        const melody = await ex.melody.boundingBox();
        expect(strip && firstKey && strip.x + strip.width <= firstKey.x).toBe(true);
        expect(strip && melody && strip.y >= melody.y + melody.height).toBe(true);

        const skip = await ex.skip.boundingBox();
        for (let i = 1; i < MELODY_LEVELS[2].notes; i++) await ex.key('1').click();
        await expect(ex.feedback).toBeVisible();
        expect((await ex.next.boundingBox())?.y).toBeCloseTo(skip?.y ?? NaN, 0);
        // The feedback's paragraph: the melody line inside it is an inline span, whose box centre may fall between its lines.
        const feedback = ex.feedback.locator('..');
        for (const control of [ex.cadence, ex.melody, ...(await ex.slots.all()), ...(await ex.keys.all()), feedback, ex.melodyReplay, ex.next]) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
        }
        await expectNoScroll(page);
      });
    }
  });
}

test('the melody chip picks a melody level, kept after a reload, and Sing hides it', async ({ page, seed }) => {
  await seed({ features: { degrees: true } });
  await page.goto('/');
  let degrees = await openDegrees(page);
  await degrees.melodyChip(null).click();
  await page
    .getByRole('dialog', { name: en['functional.melody.title'] })
    .getByText(t('functional.melody.n', { n: 1 }), { exact: true })
    .click();
  await expect(degrees.melodyChip(1)).toBeVisible();
  await page.reload();
  degrees = await openDegrees(page);
  await expect(degrees.melodyChip(1)).toBeVisible();
  await degrees.practice('practice.sing').click();
  await expect(degrees.melodyChip(1)).toHaveCount(0);
});
