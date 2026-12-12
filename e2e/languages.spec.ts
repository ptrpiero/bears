import { DICTIONARIES, LANGUAGES } from '../src/i18n/translations';
import { test, expect } from './fixtures';
import { waitForAppFont } from './helpers';

test.describe('home tabs in every language on a narrow phone (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const language of LANGUAGES) {
    test(`${language}: every tab label fits without being truncated`, async ({ page, seed }) => {
      await seed({ settings: { language } });
      await page.goto('/');
      await waitForAppFont(page);
      const tabs = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] }).getByRole('tab');
      await expect(tabs).toHaveCount(4);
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

    test(`${language}: four equal tab columns, the bar floats above the bottom of the screen and below the page`, async ({
      page,
      seed,
    }) => {
      await seed({ settings: { language } });
      await page.goto('/');
      await waitForAppFont(page);
      const list = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] });
      const tabs = list.getByRole('tab');
      await expect(tabs).toHaveCount(4);
      await expect
        .poll(() => tabs.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width)).then((w) => Math.max(...w) - Math.min(...w)))
        .toBeLessThanOrEqual(1);
      // No safe area in the test browser: the floating bar sits 0.75 rem (12 px) above the bottom of the viewport
      // and 8 px in from each side below 360 px (the wrapper's padding).
      await expect.poll(() => list.evaluate((el) => window.innerHeight - el.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(11);
      await expect.poll(() => list.evaluate((el) => window.innerHeight - el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(13);
      await expect.poll(() => list.evaluate((el) => el.getBoundingClientRect().left)).toBeGreaterThanOrEqual(7);
      await expect.poll(() => list.evaluate((el) => window.innerWidth - el.getBoundingClientRect().right)).toBeGreaterThanOrEqual(7);
      // Scrolled to the end of the page, the pages end where the bar's wrapper starts (the wrapper is sticky
      // and in flow: at the top the page content scrolls under it).
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect
        .poll(() =>
          list.evaluate((el) => {
            const wrapper = el.parentElement as HTMLElement;
            const scroller = wrapper.previousElementSibling as HTMLElement;
            return scroller.getBoundingClientRect().bottom - wrapper.getBoundingClientRect().top;
          }),
        )
        .toBeLessThanOrEqual(1);
    });
  }
});
