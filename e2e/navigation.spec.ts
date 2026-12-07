import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

const PAGES = [en['pager.tuner'], en['pager.train'], en['pager.piano']];

test.describe('home pager @layout', () => {
  test('tabs follow the keyboard: arrows, Home and End move and focus', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    await h.tab(en['pager.train']).focus();

    const expectOn = async (label: string) => {
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      await expect(h.tab(label)).toBeFocused();
      await expect(h.panel(label)).toBeInViewport({ ratio: 0.9 });
    };
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('Home');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('ArrowLeft');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('End');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('ArrowLeft');
    await expectOn(en['pager.train']);
  });

  test('swiping between pages updates the selected tab; pages out of view are inert', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const scroller = h.training.locator('..');
    for (const [index, label] of PAGES.entries()) {
      await scroller.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' }), index);
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      for (const other of PAGES.filter((l) => l !== label)) {
        await expect(h.panel(other)).toHaveAttribute('inert', '');
      }
      await expect(h.panel(label)).not.toHaveAttribute('inert', '');
    }
  });

  test('coming back from an exercise opens the Training page', async ({ page, seed }) => {
    await seed({ settings: { practice: 'choose' } });
    await page.goto('/');
    const h = home(page);
    await h.start();
    await page.getByRole('button', { name: en['exercise.home'], exact: true }).click();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await h.tab(en['pager.piano']).click();
    await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
    await h.tab(en['pager.train']).click();
    await h.start();
    // The logo in the header is also a way home.
    await page.getByRole('button', { name: en['app.homeLabel'] }).click();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  });
});
