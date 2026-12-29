import { createT, type Language } from '../src/core/i18n/translations';
import { SESSION_LENGTHS } from '../src/core/settings/logic/settings';
import { test, expect } from './fixtures';
import { expectNoHorizontalOverflow, waitForAppFont } from './helpers';

/** The browser's own text size at 150%, a launch option of Chromium: these tests need a browser, and so a file, of their own. */
test.use({
  launchOptions: async ({ launchOptions }, use) => {
    await use({ ...launchOptions, args: [...(launchOptions.args ?? []), '--blink-settings=defaultFontSize=24'] });
  },
  viewport: { width: 390, height: 844 },
});

for (const language of ['en', 'it', 'de'] as Language[]) {
  test(`${language}: with larger text every session length stays on the screen, and ten marks become words`, async ({ page, seed }) => {
    const tl = createT(language);
    await seed({ settings: { language, sessionLength: 10, autoPlay: false } });
    await page.goto('/');
    await waitForAppFont(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('24px');
    const training = page.getByRole('tabpanel', { name: tl('pager.train') });
    const lengths = training.getByRole('radiogroup', { name: tl('start.length'), exact: true }).getByRole('radio');
    await expect(lengths).toHaveCount(SESSION_LENGTHS.length);
    for (const length of await lengths.all()) {
      const box = await length.locator('..').boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
    }
    await expectNoHorizontalOverflow(page);
    await training.getByRole('button', { name: tl('start.begin'), exact: true }).click();
    const position = page.getByRole('img', { name: tl('placement.ear.progress', { n: 1, total: 10 }) });
    await expect(position.getByText(tl('exercise.position', { n: 1, total: 10 }))).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}
