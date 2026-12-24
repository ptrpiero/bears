import { createT } from '../src/core/i18n/translations';
import { MAX_REPEATS } from '../src/core/intervals/logic/adaptive';
import { test, expect } from './fixtures';
import { waitForAppFont } from './helpers';

test.use({ reducedMotion: 'reduce' });

for (const language of ['en', 'de', 'fr'] as const) {
  const t = createT(language);
  test(`Next stays put and nothing is clipped after both verdicts in ${language} @layout`, async ({ page, seed }, info) => {
    const phone = info.project.name === 'phone';
    if (phone) await page.setViewportSize({ width: 320, height: 568 });
    await seed({ settings: { language, level: 'custom', customIntervals: ['M7', 'P4'], mode: 'descending' } });
    await page.goto('/');
    await page.getByRole('tabpanel', { name: t('pager.train') }).getByRole('button', { name: t('start.begin') }).click();
    await waitForAppFont(page);
    const feedback = page.locator('section [aria-live="polite"][aria-atomic="true"]');
    const answers = page.getByRole('group', { name: t('answers.group') });
    const next = page.getByRole('button', { name: t('exercise.next') });
    for (const width of phone ? [320, 390] : [null]) {
      if (width) await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      const places = new Set<number>();
      // One direction and two intervals force both outcomes within the repeat limit.
      const verdicts = new Set<boolean>();
      for (let i = 0; i <= MAX_REPEATS && verdicts.size < 2; i++) {
        await answers.getByRole('button').last().click();
        await expect(feedback).not.toBeEmpty();
        verdicts.add(await feedback.getByText(t('exercise.correct'), { exact: true }).isVisible());
        await expect(next).toBeInViewport({ ratio: 1 });
        expect(await feedback.evaluate((live) => live.scrollWidth - live.clientWidth)).toBe(0);
        places.add(Math.round((await next.boundingBox())!.y));
        await next.click();
      }
      expect(verdicts.size).toBe(2);
      // On a phone Next sits at the bottom of the screen, whatever the outcome says above it.
      if (phone) expect(places.size).toBe(1);
    }
  });
}
