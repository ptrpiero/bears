import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

const PAGES = [en['pager.train'], en['pager.degrees'], en['pager.piano'], en['pager.tuner']];

test.describe('home pager @layout', () => {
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

  test('opens on Intervals; arrows, Home and End reach the last page', async ({ page, seed }) => {
    await seed();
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
    await expectOn(en['pager.degrees']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('Home');
    await expectOn(en['pager.train']);
    await page.keyboard.press('End');
    await expectOn(en['pager.tuner']);
  });

  test('tab tap and swipe select the page; pages out of view are inert; the indicator follows the tab', async ({
    page,
    seed,
  }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const scroller = h.training.locator('..');
    // The indicator has no role: it is the tablist's `aria-hidden` span that holds the pill (the separator
    // has no child). Its centre must sit over the selected tab's centre, whatever the scroll position.
    const expectIndicatorUnder = async (label: string) => {
      await expect
        .poll(() =>
          h.tab(label).evaluate((tab) => {
            const indicator = tab.parentElement?.querySelector<HTMLElement>(':scope > span[aria-hidden]:has(> span)');
            if (!indicator) return Number.NaN;
            const centre = (el: Element) => {
              const box = el.getBoundingClientRect();
              return box.left + box.width / 2;
            };
            return Math.abs(centre(indicator) - centre(tab));
          }),
        )
        .toBeLessThanOrEqual(2);
    };
    await h.tab(en['pager.degrees']).click();
    await expect(h.tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.degrees).toBeInViewport({ ratio: 0.9 });
    await expectIndicatorUnder(en['pager.degrees']);

    for (const [index, label] of PAGES.entries()) {
      await scroller.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' }), index);
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      for (const other of PAGES.filter((l) => l !== label)) {
        await expect(h.panel(other)).toHaveAttribute('inert', '');
      }
      await expect(h.panel(label)).not.toHaveAttribute('inert', '');
      await expectIndicatorUnder(label);
    }
  });

  test('a leftover feature-flag value and a ?degrees=off address are ignored: four tabs, nothing rewritten', async ({
    page,
    seed,
  }) => {
    await seed();
    // The only hand-written storage value in the suite: it imitates what the removed flag left on a tester's device.
    const key = 'ear-training-intervalli:features';
    const stored = JSON.stringify({ version: 1, degrees: false });
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, stored] as const);
    await page.goto('/?degrees=off');
    const h = home(page);
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expect(h.tab(en['pager.degrees'])).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(stored);
    expect(new URL(page.url()).search).toBe('?degrees=off');
  });
});
