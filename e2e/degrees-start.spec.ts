import { test, expect, type Page } from './fixtures';
import { en, t } from './helpers';
import { home } from './pages/home';

/** Opens the Degrees page by its tab and waits until it is the selected one. */
async function openDegrees(page: Page) {
  const h = home(page);
  await h.tab(en['pager.degrees']).click();
  await expect(h.tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
  return {
    start: h.degrees.getByRole('button', { name: en['start.begin'] }),
    chip: (n: number) => h.degrees.getByRole('button', { name: t('level.n', { n }) }),
  };
}

test.describe('Degrees start page @layout', () => {
  test('Start and the level chip are visible, and the chosen level survives a reload', async ({ page, seed }) => {
    await seed({ features: { degrees: true } });
    await page.goto('/');
    const degrees = await openDegrees(page);
    await expect(degrees.start).toBeInViewport({ ratio: 1 });
    await expect(degrees.chip(1)).toBeInViewport({ ratio: 1 });

    await degrees.chip(1).click();
    await page.getByRole('radio', { name: new RegExp(t('level.n', { n: 3 })) }).check({ force: true });
    await expect(degrees.chip(3)).toBeVisible();

    await page.reload();
    const again = await openDegrees(page);
    await expect(again.chip(3)).toBeVisible();
  });
});

// Two short phone heights: a phone turned sideways and an iPhone SE turned sideways.
for (const viewport of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
]) {
  test.describe(`Degrees start page, short landscape ${viewport.width}x${viewport.height} @landscape`, () => {
    test.use({ viewport });

    test('Start and the level chip sit side by side, both visible without scrolling', async ({ page, seed }) => {
      await seed({ features: { degrees: true } });
      await page.goto('/');
      const degrees = await openDegrees(page);
      await expect(degrees.start).toBeInViewport({ ratio: 1 });
      await expect(degrees.chip(1)).toBeInViewport({ ratio: 1 });
      const start = await degrees.start.boundingBox();
      const chip = await degrees.chip(1).boundingBox();
      expect(start && chip && chip.x >= start.x + start.width).toBe(true);
    });
  });
}
