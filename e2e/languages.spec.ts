import { DICTIONARIES, LANGUAGES } from '../src/i18n/translations';
import { test, expect } from './fixtures';
import { waitForAppFont } from './helpers';

test.describe('home tabs in every language on a narrow phone (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const [tabCount, features] of [
    [3, {}],
    [4, { degrees: true }],
  ] as const) {
    for (const language of LANGUAGES) {
      test(`${language}, ${tabCount} tabs: every tab label fits without being truncated`, async ({ page, seed }) => {
        await seed({ settings: { language }, features });
        await page.goto('/');
        await waitForAppFont(page);
        const tabs = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] }).getByRole('tab');
        await expect(tabs).toHaveCount(tabCount);
        // The label is `truncate`d: wider text would end in an ellipsis.
        await expect
          .poll(() =>
            tabs.evaluateAll((els) =>
              els.flatMap((el) =>
                [...el.querySelectorAll('span')]
                  .filter((span) => span.getClientRects().length > 0 && span.scrollWidth > span.clientWidth)
                  .map((span) => span.textContent),
              ),
            ),
          )
          .toEqual([]);
        // Content-sized columns never shrink below their label: if they did not fit, the list itself would overflow.
        const list = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] });
        await expect.poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      });
    }
  }
});
