import { test, expect } from './fixtures';
import { en, expectNoHorizontalOverflow, openVoiceStep } from './helpers';
import { home } from './pages/home';

test.describe('smoke @layout @engines', () => {
  test('loads on the Training page and switches between the pages', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.startButton).toBeVisible();

    await h.tab(en['pager.tuner']).click();
    await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.tuner.getByRole('button', { name: en['tuner.startLabel'] })).toBeInViewport();

    await h.tab(en['pager.piano']).click();
    await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.piano.getByRole('group', { name: en['piano.keyboard'] })).toBeInViewport();
  });

  test('no page is wider than the viewport', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    for (const label of [en['pager.train'], en['pager.voice'], en['pager.piano'], en['pager.tuner']]) {
      await h.tab(label).click();
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      await expectNoHorizontalOverflow(page);
    }
  });
});

test.describe('short landscape @landscape', () => {
  test('Training: Start is visible without scrolling', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    await expect(home(page).startButton).toBeInViewport();
  });

  test('Tuner: the start button is visible without scrolling', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    await h.tab(en['pager.tuner']).click();
    await expect(h.tuner.getByRole('button', { name: en['tuner.startLabel'] })).toBeInViewport();
  });

  test('listening round: answers and replay are visible without scrolling', async ({ page, seed }) => {
    await seed({ settings: { practice: 'choose', level: 1 } });
    await page.goto('/');
    await home(page).start();
    const answers = page.getByRole('group', { name: en['answers.group'] }).getByRole('button');
    await expect(answers.first()).toBeVisible();
    for (const answer of await answers.all()) await expect(answer).toBeInViewport();
    await expect(page.getByRole('button', { name: new RegExp(`^${en['exercise.replay']}`) })).toBeInViewport();
  });

  test('singing round: the record button is visible without scrolling', async ({ page, seed }) => {
    await seed({ settings: { practice: 'sing', singLevel: 1 } });
    await page.goto('/');
    await home(page).start();
    await expect(page.getByRole('button', { name: en['sing.record'], exact: true })).toBeInViewport();
  });

  test('onboarding: the voice cards are visible without scrolling', async ({ page, seed }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await openVoiceStep(page);
    const cards = page.getByRole('group', { name: en['start.voice'] }).getByRole('checkbox');
    await expect(cards).toHaveCount(4);
    for (const card of await cards.all()) await expect(card).toBeInViewport();
  });

});
