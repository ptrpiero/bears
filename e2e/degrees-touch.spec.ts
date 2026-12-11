import { FUNCTIONAL_LEVELS, MASTERY_MIN_ANSWERS, MASTERY_WINDOW, rightAnswer } from '../src/test/functional';
import { test, expect, type Page } from './fixtures';
import { degreeName, en } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';

/** The smallest touch target (CSS px) of an interactive control: designer §10.4. */
const MIN_TARGET = 44;

/** Every button of the exercise, the session bar and the level offer included, is at least `MIN_TARGET` in both dimensions. */
async function expectTouchTargets(page: Page): Promise<void> {
  const section = page.getByRole('region', { name: en['functional.question'] });
  const buttons = await section.getByRole('button').all();
  expect(buttons.length, 'the exercise has controls').toBeGreaterThan(0);
  for (const button of buttons) {
    // The layout size: unlike the bounding box it ignores the pop and shake transforms of the answered keys.
    const box = await button.evaluate((el) => ({ width: (el as HTMLElement).offsetWidth, height: (el as HTMLElement).offsetHeight }));
    const name = (await button.getAttribute('aria-label')) ?? (await button.textContent());
    expect(box.width, `${name}: width`).toBeGreaterThanOrEqual(MIN_TARGET);
    expect(box.height, `${name}: height`).toBeGreaterThanOrEqual(MIN_TARGET);
  }
  // Nothing widens the document (mobile browsers would zoom the app out).
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  expect(scrollWidth, 'document wider than the viewport').toBeLessThanOrEqual(innerWidth);
}

for (const viewport of [
  { width: 320, height: 640 },
  { width: 348, height: 640 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 568, height: 320 },
  { width: 667, height: 375 },
]) {
  test.describe(`Degrees exercise touch targets ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    // Level 3 is the seven-key major row; 5 and 6 the minor ones, 7 and 8 the chromatic ones (the altered keys on a second
    // row, wrapped to rows of four below 348 px).
    for (const level of [3, 5, 6, 7, 8] as const) {
      test(`every control is at least 44 px, before and after the answer (level ${level})`, async ({ page, seed }) => {
        await seed({ features: { degrees: true }, functional: { level } });
        await page.goto('/');
        await (await openDegrees(page)).start.click();
        const ex = degreesExercise(page);
        const degrees = FUNCTIONAL_LEVELS[level].degrees;
        await expect(ex.keys).toHaveCount(degrees.length);
        // The DOM order is the pitch order, whatever the layout.
        expect(await ex.keys.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))).toEqual(degrees.map((degree) => degreeName(degree)));
        await expectTouchTargets(page);
        await ex.keys.first().click();
        await expect(ex.resolution).toBeVisible();
        await expectTouchTargets(page);
      });
    }

    test('every control is at least 44 px with the level offer shown', async ({ page, seed }) => {
      const level1 = FUNCTIONAL_LEVELS[1].degrees;
      const rounds = Math.max(MASTERY_WINDOW, Math.ceil(MASTERY_MIN_ANSWERS / level1.length));
      await seed({
        features: { degrees: true },
        functional: { answers: Array.from({ length: rounds }, () => level1.map((d) => rightAnswer(d))).flat() },
      });
      await page.goto('/');
      await (await openDegrees(page)).start.click();
      const ex = degreesExercise(page);
      await ex.keys.first().click();
      await expect(page.getByRole('status')).toBeVisible();
      await expectTouchTargets(page);
    });
  });
}
