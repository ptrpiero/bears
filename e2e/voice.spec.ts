import { createT, LANGUAGES } from '../src/core/i18n/translations';
import { VOICE_RANGES } from '../src/core/music/logic/voices';
import { test, expect, type Page } from './fixtures';
import { en, expectNoHorizontalOverflow, expectNotCovered, waitForAppFont } from './helpers';
import { home } from './pages/home';

const historyLength = (page: Page) => page.evaluate(() => history.length);

test('the range question keeps its actions in view, also while measuring @landscape', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.voice']).click();
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await expect(page.getByRole('button', { name: en['onboarding.next'] })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: en['onboarding.measure'] }).click();
  await expect(page.getByRole('button', { name: en['onboarding.setRange'] })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: en['common.close'] }).click();
  await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeFocused();
});

test('Back goes from the range question to Voice, then to Training, and adds nothing to the history', async ({ page, seed }) => {
  await seed({ settings: { voices: ['T'] } });
  await page.goto('/');
  const h = home(page);
  const title = page.getByRole('heading', { name: en['onboarding.voice'] });
  const start = await historyLength(page);
  await h.tab(en['pager.voice']).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await expect(title).toBeFocused();
  await page.goBack();
  await expect(h.voice.getByRole('button', { name: en['voice.set'] })).toBeFocused();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await page.goBack();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');

  // Answered in the app instead: Voice again, and one Back from Training.
  await h.tab(en['pager.voice']).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await page.getByRole('button', { name: en['onboarding.next'] }).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.evaluate(() => history.state?.bearsAway)).toBe(1);
  await page.goBack();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  expect(await historyLength(page)).toBeLessThanOrEqual(start + 2);
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [667, 375], [568, 320]] as const) {
  test.describe(`Voice at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

    for (const language of LANGUAGES) {
      test(`${language}: the home and the range question show whole, with their action in view`, async ({ page, seed }) => {
        const tl = createT(language);
        // A measured range adds the fifth card, the most the question has to fit.
        await seed({ settings: { language, measuredRange: VOICE_RANGES.T } });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        const panel = page.getByRole('tabpanel', { name: tl('pager.voice') });
        const chip = panel.getByRole('button');
        for (const part of [panel.getByText(tl('voice.rest')), chip]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        await expectNoHorizontalOverflow(page);
        await chip.click();

        const next = page.getByRole('button', { name: tl('onboarding.next'), exact: true });
        const controls = [next, page.getByRole('button', { name: tl('onboarding.preview') }), page.getByRole('button', { name: tl('onboarding.measure') }), page.getByRole('button', { name: tl('common.close') })];
        for (const control of controls) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        const cards = page.getByRole('group', { name: tl('onboarding.voice') }).locator('label');
        await expect(cards).toHaveCount(5);
        for (const card of await cards.all()) {
          await expect(card).toBeInViewport({ ratio: 1 });
          expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          expect((await card.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        await expectNoHorizontalOverflow(page);
      });
    }
  });
}
