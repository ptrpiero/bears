import { LANGUAGE_NAMES } from '../src/core/i18n/translations';
import { DICTIONARIES } from '../src/test/dictionaries';
import { test, expect } from './fixtures';
import { en, expectNotCovered } from './helpers';
import { expectShapeAt, home } from './pages/home';

const PAGES = [en['pager.train'], en['pager.voice'], en['pager.tuner'], en['pager.piano']];

test.describe('home pager @layout', () => {
  test('coming back from an exercise opens the Training page', async ({ page, seed }) => {
    await seed({ settings: { practice: 'choose' } });
    await page.goto('/');
    const h = home(page);
    await h.start();
    await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).click();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await h.tab(en['pager.piano']).click();
    await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
    await h.tab(en['pager.train']).click();
    await h.start();
    // The logo in the header is also a way home.
    await page.getByRole('button', { name: en['app.homeLabel'] }).click();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  });

  test('opens on Training; arrows, Home and End reach the last page', async ({ page, seed }) => {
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
    await expectOn(en['pager.voice']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('End');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('ArrowRight');
    await expectOn(en['pager.piano']);
    await page.keyboard.press('ArrowLeft');
    await expectOn(en['pager.tuner']);
    await page.keyboard.press('Home');
    await expectOn(en['pager.train']);
    await page.keyboard.press('End');
    await expectOn(en['pager.piano']);
  });

  test('Back returns from either tool and an exercise to the selected training type', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const rootLength = await page.evaluate(() => history.length);
    await h.degreesChoice.locator('..').click();
    await h.tab(en['pager.tuner']).click();
    await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await h.tab(en['pager.piano']).click();
    await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
    await page.goBack();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.degreesChoice).toBeChecked();
    await h.start();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await page.goBack();
    await expect(h.degreesChoice).toBeChecked();
    expect(await page.evaluate(() => history.length)).toBe(rootLength + 1);
    await expect(h.training).toBeInViewport({ ratio: 0.9 });
  });

  test('distant tabs slide in both directions without selecting the sections in between', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const tablist = page.getByRole('tablist');
    const scroller = h.training.locator('..');
    await expectShapeAt(tablist, 0);

    for (const target of [3, 0]) {
      const readMotion = await scroller.evaluateHandle((el) => {
        const bar = document.querySelector('[role="tablist"]')!;
        const shape = bar.querySelector(':scope > [aria-hidden]')!;
        const tabs = bar.querySelectorAll('[role="tab"]');
        const left = (tab: Element) => tab.getBoundingClientRect().left;
        const result = { slid: false, selectedBetween: false };
        const observe = () => {
          const progress = el.scrollLeft / el.clientWidth;
          if (progress > 0.5 && progress < 2.5 && left(shape) > left(tabs[0]!) && left(shape) < left(tabs[3]!)) {
            result.slid = true;
          }
          result.selectedBetween ||= [tabs[1], tabs[2]].some(tab => tab?.getAttribute('aria-selected') === 'true');
        };
        el.addEventListener('scroll', observe);
        return () => {
          el.removeEventListener('scroll', observe);
          return result;
        };
      });
      if (target === 3) await h.tab(en['pager.piano']).click();
      else {
        // The previous slide's scrollend can arrive after Home has started the return trip.
        await scroller.evaluate(el => {
          document.addEventListener('keydown', () => el.dispatchEvent(new Event('scrollend')), { once: true });
        });
        await h.tab(en['pager.piano']).press('Home');
      }
      await expect(h.tab(PAGES[target]!)).toHaveAttribute('aria-selected', 'true');
      await expectShapeAt(tablist, target);
      expect(await readMotion.evaluate(read => read())).toEqual({ slid: true, selectedBetween: false });
    }
  });

  test('a second key redirects a slide and a swipe can take over', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const tablist = page.getByRole('tablist');
    await h.tab(en['pager.train']).press('End');
    await page.keyboard.press('ArrowLeft');
    await expect(h.tab(en['pager.tuner'])).toBeFocused();
    await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await expectShapeAt(tablist, 2);

    // Interrupt the return to Training on its first scroll event and snap to Voice.
    await h.tuner.locator('..').evaluate(el => {
      el.addEventListener('scroll', () => {
        el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
        el.scrollTo({ left: el.clientWidth, behavior: 'instant' });
      }, { once: true });
    });
    await h.tab(en['pager.train']).click();
    await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
    await expectShapeAt(tablist, 1);
  });

  test('tab tap and swipe select the page; pages out of view are inert; the shape follows the tab', async ({
    page,
    seed,
  }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const scroller = h.training.locator('..');
    const tablist = page.getByRole('tablist', { name: en['pager.label'] });
    await h.tab(en['pager.piano']).click();
    await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
    await expect(h.piano).toBeInViewport({ ratio: 0.9 });
    await expectShapeAt(tablist, PAGES.indexOf(en['pager.piano']));

    for (const [index, label] of PAGES.entries()) {
      await scroller.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' }), index);
      await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
      for (const other of PAGES.filter((l) => l !== label)) {
        await expect(h.panel(other)).toHaveAttribute('inert', '');
      }
      await expect(h.panel(label)).not.toHaveAttribute('inert', '');
      await expectShapeAt(tablist, index);
    }
  });

  test('the shape of the current tab stays on it when the screen turns, the text size or the language changes', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const tablist = page.getByRole('tablist');
    await h.tab(en['pager.tuner']).click();
    await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await expectShapeAt(tablist, PAGES.indexOf(en['pager.tuner']));
    for (const viewport of [{ width: 320, height: 640 }, { width: 640, height: 360 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await expectShapeAt(tablist, PAGES.indexOf(en['pager.tuner']));
      await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    }
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '125%'));
    await expectShapeAt(tablist, PAGES.indexOf(en['pager.tuner']));
    await h.headerButton(en['app.settings']).click();
    await page.getByRole('dialog', { name: en['settings.title'] }).getByRole('combobox', { name: en['settings.language'] }).selectOption(LANGUAGE_NAMES.es);
    await page.keyboard.press('Escape');
    await expect(h.tab(DICTIONARIES.es['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await expectShapeAt(tablist, PAGES.indexOf(en['pager.tuner']));
  });

  // Regression: turning the screen during the scroll to a page could open the next one.
  test('pages that get narrower while they scroll stay on the same page', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    await h.tab(en['pager.tuner']).click();
    await expect(h.tuner).toBeInViewport({ ratio: 0.95 });
    // The browser reports a scroll before the new size: the old position, cut to the end of the narrower pages.
    await h.tuner.locator('..').evaluate((el) => {
      const before = el.clientWidth;
      el.style.setProperty('scroll-snap-type', 'none');
      el.style.setProperty('margin-right', `${before * 0.6}px`);
      if (el.clientWidth * 1.5 > before) throw new Error('the pages did not get narrow enough');
      el.dispatchEvent(new Event('scroll'));
    });
    await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await expectShapeAt(page.getByRole('tablist'), PAGES.indexOf(en['pager.tuner']));
    await expect.poll(() => h.tuner.locator('..').evaluate((el) => el.scrollLeft / el.clientWidth)).toBeCloseTo(PAGES.indexOf(en['pager.tuner']), 1);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('a tab tap moves the shape at once, in place and in width', async ({ page, seed }) => {
      await seed();
      await page.goto('/');
      const h = home(page);
      const tablist = page.getByRole('tablist');
      for (const label of [en['pager.tuner'], en['pager.piano'], en['pager.voice'], en['pager.train']]) {
        await h.tab(label).click();
        await expect(h.tab(label)).toHaveAttribute('aria-selected', 'true');
        await expectShapeAt(tablist, PAGES.indexOf(label));
      }
    });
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
    await expect(h.degreesChoice).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(stored);
    expect(new URL(page.url()).search).toBe('?degrees=off');
  });
});

test.describe('home help bubble @layout', () => {
  test('stays whole inside the screen, over the page, and gives the focus back', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    const help = h.training.getByRole('button', { name: en['help.open'] });
    for (const width of [null, 320]) {
      if (width) await page.setViewportSize({ width, height: 640 });
      await help.click();
      const bubble = h.training.getByText(en['start.goal.choose']);
      await expect(bubble).toBeInViewport({ ratio: 1 });
      await expectNotCovered(bubble);
      const box = (await bubble.boundingBox())!;
      const right = await page.evaluate(() => document.documentElement.clientWidth);
      expect(box.x).toBeGreaterThanOrEqual(12);
      expect(box.x + box.width).toBeLessThanOrEqual(right - 12);
      await page.keyboard.press('Escape');
      await expect(bubble).toHaveCount(0);
      await expect(help).toBeFocused();
    }
  });
});
