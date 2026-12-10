import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

const PAGES = [en['pager.tuner'], en['pager.train'], en['pager.piano']];
const PAGES_WITH_DEGREES = [...PAGES, en['pager.degrees']];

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

test.describe('home pager with the Degrees page @layout', () => {
  test('opens on Training; arrows, Home and End reach the fourth page', async ({ page, seed }) => {
    await seed({ features: { degrees: true } });
    await page.goto('/');
    const h = home(page);
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await h.tab(en['pager.train']).focus();

    const expectOn = async (label: string) => {
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      await expect(h.tab(label)).toBeFocused();
      await expect(h.panel(label)).toBeInViewport({ ratio: 0.9 });
    };
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.degrees']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.degrees']);
    await page.keyboard.press('Home');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('End');
    await expectOn(en['pager.degrees']);
  });

  test('tab tap and swipe select the page; pages out of view are inert; the indicator follows the tab', async ({
    page,
    seed,
  }) => {
    await seed({ features: { degrees: true } });
    await page.goto('/');
    const h = home(page);
    const scroller = h.training.locator('..');
    // The indicator is measured (the tabs differ in width): it covers the selected tab. It has no role, so
    // it is the one structural query: the tablist's direct `aria-hidden` span.
    const expectIndicatorUnder = async (label: string) => {
      await expect
        .poll(() =>
          h.tab(label).evaluate((el) => {
            const tab = el as HTMLElement;
            const bar = tab.parentElement?.querySelector<HTMLElement>(':scope > span[aria-hidden]');
            return Math.abs((bar?.offsetLeft ?? -99) - tab.offsetLeft) + Math.abs((bar?.offsetWidth ?? -99) - tab.offsetWidth);
          }),
        )
        .toBeLessThanOrEqual(1);
    };
    await h.tab(en['pager.degrees']).click();
    await expect(h.tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.degrees).toBeInViewport({ ratio: 0.9 });
    await expectIndicatorUnder(en['pager.degrees']);

    for (const [index, label] of PAGES_WITH_DEGREES.entries()) {
      await scroller.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' }), index);
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      for (const other of PAGES_WITH_DEGREES.filter((l) => l !== label)) {
        await expect(h.panel(other)).toHaveAttribute('inert', '');
      }
      await expect(h.panel(label)).not.toHaveAttribute('inert', '');
      await expectIndicatorUnder(label);
    }
  });
});
