import { FUNCTIONAL_LEVELS } from '../src/test/functional';
import { test, expect } from './fixtures';
import { en } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';

test.beforeEach(async ({ seed }) => {
  await seed({ features: { degrees: true } });
});

async function startExercise(page: Parameters<typeof openDegrees>[0]) {
  await page.goto('/');
  await (await openDegrees(page)).start.click();
  return degreesExercise(page);
}

test('degrees: a digit answers, then compares, while the focus is inside the exercise', async ({ page }) => {
  const ex = await startExercise(page);
  await expect(ex.note).toBeFocused();
  const [first, , last] = FUNCTIONAL_LEVELS[1].degrees;
  // A digit that no key of level 1 answers does nothing.
  await page.keyboard.press('2');
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.group']);

  await page.keyboard.press(first ?? '1');
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.compare']);
  await expect(ex.next).toBeFocused();

  const lit = await ex.recordLit();
  await page.keyboard.press(last ?? '5');
  await expect.poll(lit.read).toContain(last);
  await expect(ex.lit).toHaveCount(0);
});

test('degrees: digits do nothing in a sheet, nor with a modifier', async ({ page }) => {
  const ex = await startExercise(page);
  await expect(ex.note).toBeFocused();
  await page.keyboard.press('Control+1');
  await page.keyboard.press('Alt+1');
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.group']);

  await page.getByRole('button', { name: en['app.settings'] }).click();
  const sheet = page.getByRole('dialog', { name: en['settings.title'] });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('1');
  await sheet.getByRole('button', { name: en['settings.close'] }).click();
  await expect(sheet).toBeHidden();
  await expect(ex.row).toHaveAccessibleName(en['functional.answers.group']);
});
