import type { Locator } from '@playwright/test';
import { DICTIONARIES } from '../src/test/dictionaries';
import type { Attempt } from '../src/core/intervals/logic/stats';
import { test, expect, type Page } from './fixtures';
import { expectNoHorizontalOverflow, waitForAppFont } from './helpers';

/** German: usually the longest UI language (compound words), so the one most likely to overflow. */
const de = DICTIONARIES.de;

/**
 * Every visible text inside a button, a tab or a segment label (radio) of `scope` lies within that
 * control's box, and every such control within the scope's box: nothing is clipped or spills out. Text
 * is measured with ranges, so decorations such as the animated rings around Start do not count. No
 * scroll container in the scope (a dialog's body, for instance) scrolls sideways either: a control
 * that grew to fit its label would push its container wider and be cut there.
 */
async function expectNoClippedLabels(scope: Locator): Promise<void> {
  const clipped = await scope.evaluate((root) => {
    const found: string[] = [];
    const hidden = (el: Element) =>
      el.closest('[inert], .sr-only, [aria-hidden="true"]') !== null || el.getClientRects().length === 0 || getComputedStyle(el).clipPath !== 'none'; // `max-lg:sr-only`
    const outside = (r: DOMRect, box: DOMRect, vertical: boolean) =>
      r.left < box.left - 1 ||
      r.right > box.right + 1 ||
      (vertical && (r.top < box.top - 1 || r.bottom > box.bottom + 1));
    const scopeBox = root.getBoundingClientRect();
    for (const control of root.querySelectorAll('button, [role="tab"], label')) {
      if (hidden(control)) continue;
      const box = control.getBoundingClientRect();
      if (outside(box, scopeBox, false)) found.push(`control: ${control.textContent?.trim()}`);
      const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim();
        if (!text || !node.parentElement || hidden(node.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        if (outside(range.getBoundingClientRect(), box, true)) found.push(`text: ${text}`);
      }
    }
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (getComputedStyle(el).overflowX === 'visible' || hidden(el)) continue;
      if (el.scrollWidth > el.clientWidth + 1) {
        found.push(`scrolls sideways: ${el.tagName} ${el.textContent?.trim().slice(0, 30)}`);
      }
    }
    return found;
  });
  expect(clipped, 'labels that do not fit their control').toEqual([]);
}

const now = new Date();
const STATS: Attempt[] = [
  { practice: 'choose', intervalId: 'M3', correct: true, date: now },
  { practice: 'choose', intervalId: 'm2', correct: false, date: now },
  { practice: 'sing', intervalId: 'P5', points: 2, date: now },
];

async function checkTrainingSettingsAndStats(page: Page): Promise<void> {
  const training = page.getByRole('tabpanel', { name: de['pager.train'] });
  const header = page.getByRole('banner');
  for (const practice of ['practice.choose', 'practice.sing'] as const) {
    const choice = training.getByRole('radio', { name: de[practice] });
    await choice.locator('..').click();
    await expect(choice).toBeChecked();
    await expectNoHorizontalOverflow(page);
    await expectNoClippedLabels(header);
    await expectNoClippedLabels(page.getByRole('tablist'));
    await expectNoClippedLabels(training);

    await header.getByRole('button', { name: de['app.settings'] }).click();
    const settings = page.getByRole('dialog', { name: de['settings.title'] });
    await expect(settings).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectNoClippedLabels(settings);
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
  }

  await header.getByRole('button', { name: de['stats.open'] }).click();
  const stats = page.getByRole('dialog', { name: de['stats.title'] });
  await expect(stats).toBeVisible();
  for (const practice of ['practice.choose', 'practice.sing'] as const) {
    await stats.getByText(de[practice], { exact: true }).click();
    await expect(stats.getByRole('radio', { name: de[practice] })).toBeChecked();
    await expectNoHorizontalOverflow(page);
    await expectNoClippedLabels(stats);
    // Tiles are not controls: their labels must not be wider than the tile either.
    const tileLabel = stats.getByText(de[practice === 'practice.sing' ? 'stats.score' : 'stats.accuracy'], { exact: true });
    const tileOverflow = await tileLabel.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(tileOverflow, 'stats tile label overflows').toBeLessThanOrEqual(0);
  }
}

/** The Degrees sing exercise (its hint label included) and the Degrees section of Stats in Sing. */
async function checkDegreesSing(page: Page): Promise<void> {
  await page.getByRole('radio', { name: de['pager.degrees'] }).locator('..').click();
  await expect(page.getByRole('radio', { name: de['pager.degrees'] })).toBeChecked();
  await page.getByRole('tabpanel', { name: de['pager.train'] }).getByRole('button', { name: de['start.begin'] }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${de['functional.drone']}`) })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoClippedLabels(page.getByRole('main'));

  await page.getByRole('button', { name: de['app.homeLabel'], exact: true }).click();
  await page.getByRole('banner').getByRole('button', { name: de['stats.open'] }).click();
  const stats = page.getByRole('dialog', { name: de['stats.title'] });
  await expect(stats.getByRole('radio', { name: de['practice.sing'] })).toBeChecked();
  await expectNoHorizontalOverflow(page);
  await expectNoClippedLabels(stats);
}

const DEGREES_SING = { settings: { language: 'de' }, functional: { practice: 'sing', sung: [{ degree: '5', points: 2 }] } } as const;

test.describe('German layout @layout', () => {
  test('Training, Settings and Stats fit: no horizontal overflow, no clipped labels', async ({ page, seed }) => {
    await seed({ settings: { language: 'de' }, stats: STATS });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await waitForAppFont(page);
    await checkTrainingSettingsAndStats(page);
  });

  test('the Degrees sing exercise and its statistics fit', async ({ page, seed }) => {
    await seed(DEGREES_SING);
    await page.goto('/');
    await waitForAppFont(page);
    await checkDegreesSing(page);
  });
});

test.describe('German layout on a narrow phone (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('Training, Settings and Stats fit: no horizontal overflow, no clipped labels', async ({ page, seed }) => {
    await seed({ settings: { language: 'de' }, stats: STATS });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await waitForAppFont(page);
    await checkTrainingSettingsAndStats(page);
  });

  test('the Degrees sing exercise and its statistics fit', async ({ page, seed }) => {
    await seed(DEGREES_SING);
    await page.goto('/');
    await waitForAppFont(page);
    await checkDegreesSing(page);
  });
});
