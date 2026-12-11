import { DEFAULT_SETTINGS } from '../src/logic/settings';
import { customSpec, degreeSymbol, longestCadenceMs, MIN_CUSTOM_DEGREES } from '../src/test/functional';
import { degreeName } from '../src/test/i18n';
import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { en, expectNotCovered, t } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';

/** Playwright's default `expect` timeout (the config does not change it). */
const EXPECT_TIMEOUT_MS = 5_000;

/** Uses the widest face of this container (the runners' and many phones' system font is wider than the default here). */
async function useWideFont(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.body.style.fontFamily = '"DejaVu Sans", system-ui, sans-serif';
  });
}

/** Taps a degree's toggle (the checkbox itself is visually hidden: its label is the target). */
function toggle(sheet: Locator, degree: Parameters<typeof degreeName>[0]): Promise<void> {
  return sheet.locator('label', { has: sheet.page().getByRole('checkbox', { name: degreeName(degree) }) }).click();
}

test('a custom set on the real engine: its degrees are the keys, the answer is one of them, and the choice survives a reload', async ({ page, seed }) => {
  const set = ['1', 'b3', '5'] as const;
  await seed({ features: { degrees: true }, functional: { custom: set } });
  await page.goto('/');
  const degrees = await openDegrees(page);
  await expect(degrees.customChip).toBeVisible();
  await degrees.start.click();
  const ex = degreesExercise(page);
  await expect(ex.playing(en['functional.note'])).toBeVisible({ timeout: longestCadenceMs(DEFAULT_SETTINGS.timbre) + EXPECT_TIMEOUT_MS });
  await expect(ex.keys).toHaveText(set.map(degreeSymbol));
  // Minor (b3 among the minor degrees), so the badge names the mode and the set instead of a level.
  await expect(page.getByText(t('functional.levelBadge', { mode: en['functional.mode.minor'], level: en['level.custom'] }))).toBeVisible();
  await ex.key('1').click();
  await expect(ex.feedback).toBeVisible();
  await ex.next.click();
  await page.reload();
  await expect(await openDegrees(page).then((d) => d.customChip)).toBeVisible();
});

// The degrees sheet: twelve toggles in the widest face, on a 320 px phone, sideways and on a desktop.
test.describe('Degrees custom set sheet @layout', () => {
  test('is reached from the level list, fits the screen with its close button reachable, and applies each toggle at once', async ({ page, seed }) => {
    await seed({ features: { degrees: true }, functional: { level: 1 } });
    await page.goto('/');
    const degrees = await openDegrees(page);
    await useWideFont(page);
    await degrees.chip(1).click();
    await page.getByRole('dialog', { name: en['start.level'] }).getByText(en['level.custom'], { exact: true }).click();
    const sheet = page.getByRole('dialog', { name: t('functional.custom.title', { n: 3 }) });
    await expect(sheet.getByRole('checkbox')).toHaveCount(12);
    for (const box of await sheet.locator('label').all()) {
      await expect(box).toBeInViewport({ ratio: 1 });
      await expectNotCovered(box);
      expect((await box.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    const close = sheet.getByRole('button', { name: en['common.close'] });
    await expect(close).toBeInViewport({ ratio: 1 });
    await expectNotCovered(close);

    // A toggle is applied at once and renames the sheet; the last ones are locked at the minimum.
    await toggle(sheet, 'b2');
    const four = page.getByRole('dialog', { name: t('functional.custom.title', { n: 4 }) });
    await expect(four).toBeVisible();
    await toggle(four, 'b2');
    await toggle(page.getByRole('dialog', { name: t('functional.custom.title', { n: 3 }) }), '3');
    const two = page.getByRole('dialog', { name: t('functional.custom.title', { n: MIN_CUSTOM_DEGREES }) });
    await expect(two.getByRole('checkbox', { checked: true, disabled: true })).toHaveCount(MIN_CUSTOM_DEGREES);
    await two.getByRole('button', { name: en['common.close'] }).click();
    await expect(two).toHaveCount(0);
    await expect(degrees.customChip).toBeVisible();

    // The set is asked: its degrees are the keys (1 and 5: the minimum).
    await degrees.start.click();
    const ex = degreesExercise(page);
    await expect(ex.keys).toHaveText(customSpec(['1', '5']).degrees.map(degreeSymbol));
  });
});
