import { DEFAULT_SETTINGS } from '../src/logic/settings';
import { CHORD_LEVELS, CHORD_PATHS, longestCadenceMs, romanNumeral } from '../src/test/functional';
import { test, expect, type Page } from './fixtures';
import { en, escapeRegExp, expectNotCovered, t } from './helpers';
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

/** Every key keeps its Roman numeral inside its box and is at least 44 px each way. */
async function expectKeysFit(keys: Awaited<ReturnType<ReturnType<typeof degreesExercise>['keys']['all']>>): Promise<void> {
  for (const key of keys) {
    const box = await key.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(MIN_KEY);
    expect(box?.height).toBeGreaterThanOrEqual(MIN_KEY);
    expect(await key.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
}

test('a chord round on the real engine: the chord plays, the answer names it, and its continuation lights the keys in order', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { chord: 3 } });
  await page.goto('/');
  const degrees = await openDegrees(page);
  await expect(degrees.chordChip(3)).toBeVisible();
  await degrees.start.click();
  const ex = degreesExercise(page);
  await expect(page.getByRole('heading', { name: en['functional.chord.question'] })).toBeVisible();
  await expect(ex.playing(en['functional.chord'])).toBeVisible({ timeout: longestCadenceMs(DEFAULT_SETTINGS.timbre) + EXPECT_TIMEOUT_MS });
  await expect(ex.chord).toHaveAccessibleName(en['functional.chord'], { timeout: DEFAULT_SETTINGS.noteDuration * 1000 + EXPECT_TIMEOUT_MS });
  await expect(ex.chordRow.getByRole('button')).toHaveText(CHORD_LEVELS[3].roots.map((root) => romanNumeral('major', root)));

  const lit = await ex.recordLit(ex.chordRow);
  await ex.chordKey('major', '1').click();
  const root = await ex.chordAnswer('major', CHORD_LEVELS[3].roots);
  await expect(ex.chordRow).toHaveAccessibleName(en['functional.chord.compare']);
  const path = CHORD_PATHS.major[root] ?? [];
  expect(path.length).toBeGreaterThan(0);
  // The continuation (autoPlay), chord by chord: each chord's key lights, then nothing stays lit.
  await expect.poll(() => lit.read(), { timeout: path.length * 1000 + EXPECT_TIMEOUT_MS }).toEqual(path.map((r) => romanNumeral('major', r)));
  await expect(ex.chordRow.locator('[aria-current="true"]')).toHaveCount(0);
  await expect(ex.resolution).toBeVisible();
  await ex.next.click();
  await expect(ex.skip).toBeVisible();
});

test('the chip picks a chord level, kept after a reload; the level chip comes back with single degrees', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { level: 2 } });
  await page.goto('/');
  let degrees = await openDegrees(page);
  await degrees.melodyChip(null).click();
  const sheet = page.getByRole('dialog', { name: en['functional.melody.title'] });
  await sheet.getByText(t('functional.chords.n', { n: 5 }), { exact: true }).click();
  await expect(degrees.chordChip(5)).toBeVisible();
  await expect(degrees.chip(2)).toHaveCount(0);
  await page.reload();
  degrees = await openDegrees(page);
  await expect(degrees.chordChip(5)).toBeVisible();
  await degrees.chordChip(5).click();
  await sheet.getByText(t.plural('functional.melody.notes', 1, { n: 1 }), { exact: true }).click();
  await expect(degrees.chip(2)).toBeVisible();
});

// The narrowest phone in portrait: C3's seven numerals and C5's two rows fit their keys in the widest face.
test.describe('Degrees chords, 320 px portrait', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const chord of [3, 5] as const) {
    test(`chord level ${chord}: every key holds its numeral`, async ({ page, seed }) => {
      await seed({ features: { degrees: true }, functional: { chord } });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      await useWideFont(page);
      const ex = degreesExercise(page);
      await expect(ex.chordRow.getByRole('button')).toHaveCount(CHORD_LEVELS[chord].roots.length);
      await expectKeysFit(await ex.chordRow.getByRole('button').all());
      // Nothing widens the document (a phone in portrait may scroll down to Skip).
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    });
  }
});

// A phone turned sideways, a smaller one and an iPhone SE turned sideways (designer §9).
for (const viewport of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
]) {
  test.describe(`Degrees chords, short landscape ${viewport.width}x${viewport.height} @landscape`, () => {
    test.use({ viewport });

    // C3 (one row of seven keys) and C5 (minor: two rows), in the widest face.
    for (const chord of [3, 5] as const) {
      test(`chord level ${chord}: the card, the keys and Skip / Next fit before and after the answer`, async ({ page, seed }) => {
        await seed({ features: { degrees: true }, functional: { chord } });
        await page.goto('/');
        await (await openDegrees(page)).start.click();
        await useWideFont(page);
        const ex = degreesExercise(page);
        const keys = ex.chordRow.getByRole('button');
        await expect(keys).toHaveCount(CHORD_LEVELS[chord].roots.length);
        for (const control of [ex.cadence, ex.chord, ...(await keys.all()), ex.skip]) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
        }
        await expectKeysFit(await keys.all());
        await expectNoScroll(page);

        await ex.chordKey(CHORD_LEVELS[chord].mode, '5').click();
        await expect(ex.feedback).toBeVisible();
        for (const control of [ex.cadence, ex.chord, ...(await keys.all()), ex.feedback, ex.resolution, ex.next]) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
        }
        await expectNoScroll(page);
      });
    }
  });
}

// The Questions sheet lists 1 + 3 + 5 options: on an iPhone SE turned sideways the checked one is scrolled into view and
// the close button stays reachable above the list.
test.describe('Degrees questions sheet, short landscape 568x320 @landscape', () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('opens with "Chords 5" in view and closes from its header', async ({ page, seed }) => {
    await seed({ features: { degrees: true }, functional: { chord: 5 } });
    await page.goto('/');
    const degrees = await openDegrees(page);
    await useWideFont(page);
    await degrees.chordChip(5).click();
    const sheet = page.getByRole('dialog', { name: en['functional.melody.title'] });
    const c5 = { name: new RegExp(`^${escapeRegExp(t('functional.chords.n', { n: 5 }))}`) };
    await expect(sheet.getByRole('radio', c5)).toBeChecked();
    // The whole row (label) of the checked option is on screen, not under the sticky header.
    const row = sheet.locator('label', { has: page.getByRole('radio', c5) });
    await expect(row).toBeInViewport({ ratio: 1 });
    await expectNotCovered(row);
    const close = sheet.getByRole('button', { name: en['common.close'] });
    await expect(close).toBeInViewport({ ratio: 1 });
    await expectNotCovered(close);
    await close.click();
    await expect(sheet).toHaveCount(0);
  });
});
