import { createT } from '../src/core/i18n/translations';
import { MAX_REPEATS } from '../src/core/intervals/logic/adaptive';
import { test, expect } from './fixtures';
import { waitForAppFont } from './helpers';

test.use({ reducedMotion: 'reduce' });

for (const language of ['en', 'de', 'fr'] as const) {
  const t = createT(language);
  test(`feedback and actions stay put after both verdicts in ${language} @layout`, async ({ page, seed }, info) => {
    const phone = info.project.name === 'phone';
    if (phone) await page.setViewportSize({ width: 320, height: 568 });
    await seed({ settings: { language, level: 'custom', customIntervals: ['M7', 'P4'], mode: 'descending' } });
    await page.goto('/');
    await page.getByRole('tabpanel', { name: t('pager.train') }).getByRole('button', { name: t('start.begin') }).click();
    await waitForAppFont(page);
    const feedback = page.locator('section [aria-live="polite"][aria-atomic="true"]');
    const answers = page.getByRole('group', { name: t('answers.group') });
    const measure = async (label: string) => {
      const action = page.getByRole('button', { name: label });
      const geometry = await feedback.evaluate((live) => {
        const card = live.parentElement!;
        return { live: live.clientHeight, card: card.offsetHeight, overflow: live.scrollWidth - live.clientWidth };
      });
      const y = await action.evaluate((el) => el.getBoundingClientRect().y);
      return { ...geometry, y };
    };
    for (const width of phone ? [320, 390] : [null]) {
      if (width) await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      const before = await measure(t('exercise.skip'));
      expect(before.overflow).toBe(0);
      // One direction and two intervals force both outcomes within the repeat limit.
      const verdicts = new Set<boolean>();
      for (let i = 0; i <= MAX_REPEATS && verdicts.size < 2; i++) {
        await answers.getByRole('button').last().click();
        await expect(feedback).not.toBeEmpty();
        verdicts.add(await feedback.getByText(t('exercise.correct'), { exact: true }).isVisible());
        expect(await measure(t('exercise.next'))).toEqual(before);
        await page.getByRole('button', { name: t('exercise.next') }).click();
      }
      expect(verdicts.size).toBe(2);
    }
  });
}
