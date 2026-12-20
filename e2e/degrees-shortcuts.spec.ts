import { FUNCTIONAL_LEVELS } from '../src/test/functional';
import { test, expect } from './fixtures';
import { en } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';

test.beforeEach(async ({ seed }) => {
  await seed();
});

async function startExercise(page: Parameters<typeof openDegrees>[0]) {
  await page.goto('/');
  await (await openDegrees(page)).start.click();
  return degreesExercise(page);
}

test('degrees: a digit answers, then compares, while the focus is inside the exercise', async ({ page }) => {
  const ex = await startExercise(page);
  await expect(ex.note).toBeFocused();
  const { degrees } = FUNCTIONAL_LEVELS[1];
  const first = degrees[0]!;
  const last = degrees.at(-1)!;
  // A digit that no key of level 1 answers does nothing.
  await page.keyboard.press(FUNCTIONAL_LEVELS[3].degrees.find((degree) => !degrees.includes(degree))!);
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.group']);

  await page.keyboard.press(first);
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.compare']);
  await expect(ex.next).toBeFocused();

  const lit = await ex.recordLit();
  // A tap right after the answer is taken for a double tap: press until the comparison starts.
  await expect(async () => {
    await page.keyboard.press(last);
    expect(await lit.read()).toContain(last);
  }).toPass();
  await expect(ex.lit).toHaveCount(0);
});

test('degrees: digits do nothing in a sheet, nor with a modifier', async ({ page }) => {
  const ex = await startExercise(page);
  await expect(ex.note).toBeFocused();
  const digit = FUNCTIONAL_LEVELS[1].degrees[0]!;
  await page.keyboard.press(`Control+${digit}`);
  await page.keyboard.press(`Alt+${digit}`);
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.group']);

  await page.getByRole('button', { name: en['app.settings'] }).click();
  const sheet = page.getByRole('dialog', { name: en['settings.title'] });
  await expect(sheet).toBeVisible();
  await page.keyboard.press(digit);
  await sheet.getByRole('button', { name: en['settings.close'] }).click();
  await expect(sheet).toBeHidden();
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.group']);
});
