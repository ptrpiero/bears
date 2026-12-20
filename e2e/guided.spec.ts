import { createT, LANGUAGES, type Language } from '../src/core/i18n/translations';
import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { en, expectNoHorizontalOverflow, expectNotCovered, t, waitForAppFont, useWideFont } from './helpers';
import { degreesExercise, openDegrees } from './pages/degrees';
import { home } from './pages/home';
import { SET_SIZE } from '../src/features/intervals/logic/set';

/**
 * The guided parts at the three sizes of the UX review (#24): the smallest phone, a common one and a phone turned sideways.
 * What must be tapped next is on screen and nothing covers it.
 */
async function expectReachable(...controls: Locator[]): Promise<void> {
  for (const control of controls) {
    await expect(control).toBeInViewport({ ratio: 1 });
    await expectNotCovered(control);
  }
}

const answers = (page: Page) => page.getByRole('group', { name: en['answers.group'] }).getByRole('button');

/** Start is whole and uncovered without scrolling, whatever is chosen above it. */
function startShows(): void {
  for (const language of ['en', 'de'] as Language[]) {
    test(`${language}: Start shows in both domains and practices`, async ({ page, seed }) => {
      const tl = createT(language);
      await seed({ settings: { language } });
      await page.goto('/');
      await useWideFont(page);
      await waitForAppFont(page);
      const training = page.getByRole('tabpanel', { name: tl('pager.train') });
      for (const domain of ['pager.intervals', 'pager.degrees'] as const) {
        await page.getByRole('radio', { name: tl(domain), exact: true }).locator('..').click();
        for (const practice of ['practice.choose', 'practice.sing'] as const) {
          await training.getByRole('radio', { name: tl(practice), exact: true }).locator('..').click();
          await expectReachable(training.getByRole('button', { name: tl('start.begin'), exact: true }));
          await expectNoHorizontalOverflow(page);
        }
      }
    });
  }
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390]] as const) {
  test.describe(`guided practice at ${width}x${height} @smallscreen`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

    startShows();

    test('a miss shows what to do next; a full set ends in its recap', async ({ page, seed }) => {
      await seed({ settings: { level: 1, autoPlay: false } });
      await page.goto('/');
      await useWideFont(page);
      await page.getByRole('button', { name: t('start.set', { n: SET_SIZE }) }).click();
      const next = page.getByRole('button', { name: en['exercise.next'] });
      let misses = 0;
      for (let n = 1; n <= SET_SIZE; n++) {
        await expect(page.getByText(t('placement.ear.progress', { n, total: SET_SIZE }))).toBeVisible();
        await answers(page).first().click();
        await expectReachable(next);
        const retry = page.getByRole('button', { name: new RegExp(`^${en['sing.retry']}`) });
        if (await retry.isVisible()) {
          misses++;
          await expectReachable(retry, page.getByRole('button', { name: new RegExp(`^${en['sing.compare']}`) }));
        }
        await expectNoHorizontalOverflow(page);
        await next.click();
      }
      expect(misses).toBeGreaterThan(0);
      await expect(page.getByRole('heading', { name: en['set.title'] })).toBeFocused();
      await expectReachable(page.getByRole('button', { name: en['set.again'] }));
    });

    test('level 8 with full names: every answer can be reached and tapped', async ({ page, seed }) => {
      await seed({ settings: { level: 8, intervalNames: 'full', autoPlay: false } });
      await page.goto('/');
      await useWideFont(page);
      await home(page).start();
      await waitForAppFont(page);
      for (const answer of await answers(page).all()) {
        expect(await answer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        const box = await answer.boundingBox();
        expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
      }
      await answers(page).last().click();
      await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeFocused();
      await expectNoHorizontalOverflow(page);
    });

    test('a melody: Undo and Check are reachable, then the answer lines up with the target', async ({ page, seed }) => {
      await seed({ settings: { melodyCheck: true, autoPlay: false }, functional: { level: 3, melody: 2 } });
      await page.goto('/');
      await useWideFont(page);
      await (await openDegrees(page)).start.click();
      const ex = degreesExercise(page);
      for (const degree of ['1', '2', '3']) await ex.key(degree).click();
      const check = page.getByRole('button', { name: en['functional.melody.check'] });
      await check.scrollIntoViewIfNeeded();
      await expectReachable(check);
      await ex.undo.scrollIntoViewIfNeeded();
      await expectReachable(ex.undo);
      await check.click();
      await expect(ex.feedback).toBeVisible();
      for (const slot of await ex.slots.all()) expect(await slot.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expectNoHorizontalOverflow(page);
    });

    for (const domain of ['intervals', 'degrees'] as const) {
      for (const language of LANGUAGES) {
        test(`${language}, ${domain}: a refused microphone leaves every way on in view`, async ({ page, seed, voice }) => {
          const tl = createT(language);
          await seed({ settings: { practice: 'sing', language, trainingDomain: domain }, functional: { practice: 'sing' } });
          await page.goto('/');
          await useWideFont(page);
          await waitForAppFont(page);
          await voice.deny();
          await page.getByRole('button', { name: tl('start.begin'), exact: true }).click();
          await expect(page.getByRole('alert')).toHaveText(tl('sing.micDenied'));
          await expectReachable(
            ...(['sing.retry', 'sing.listenInstead', 'sing.hearAnswer', 'sing.skip'] as const).map((key) => page.getByRole('button', { name: tl(key), exact: true })),
          );
          await expectNoHorizontalOverflow(page);
        });
      }
    }
  });
}

test.describe('the smallest phone sideways, 568x320 @smallscreen', () => {
  test.use({ viewport: { width: 568, height: 320 }, reducedMotion: 'reduce' });
  startShows();
});
