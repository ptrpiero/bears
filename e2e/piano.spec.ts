import { buildLayout, COMPUTER_CODES, FIRST_KEY, intervalBetween, LAST_KEY, LOWEST_BASE_C, MIDDLE_C } from '../src/core/music/logic/piano';
import { pianoIntervalName } from '../src/core/i18n/labels';
import { noteName, spokenNoteName } from '../src/core/i18n/format';
import { test, expect, type Page } from './fixtures';
import { en, t, templatePattern } from './helpers';
import { home } from './pages/home';

const board = (page: Page) => home(page).piano.getByRole('group', { name: en['piano.keyboard'] });
const key = (page: Page, midi: number) =>
  board(page).getByRole('button', { name: spokenNoteName(midi, 'en'), exact: true });
const keyLabel = (page: Page, midi: number) => key(page, midi).getByText(noteName(midi, 'en'), { exact: true });
const heldWhite = /(^|\s)bg-accent(\s|$)/;
/** A note's badge in the reading card. */
const badge = (page: Page, midi: number) => home(page).piano.getByRole('status').getByText(noteName(midi, 'en'), { exact: true });

async function openPiano(page: Page): Promise<void> {
  const tab = home(page).tab(en['pager.piano']);
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}

/** Two fingers down at once (Playwright's touchscreen taps one point at a time). */
async function holdTogether(page: Page, a: number, b: number): Promise<void> {
  for (const midi of [a, b]) {
    await key(page, midi).dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: midi === a, button: 0 });
  }
}

/** The lowest text contrast among the named keys, whatever their fill. */
const lowestNameContrast = (page: Page): Promise<number> =>
  board(page).locator('button:has(> span[aria-hidden="true"])').evaluateAll((keys) => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!pen) throw new Error('no canvas');
    const luminance = (color: string): number => {
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return Math.min(...keys.map((el) => {
      const [low = 0, high = 0] = [getComputedStyle(el).backgroundColor, getComputedStyle(el.firstElementChild ?? el).color].map(luminance).sort((a, b) => a - b);
      return (high + 0.05) / (low + 0.05);
    }));
  });

test('piano: a phone opens on the whole octave of middle C', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  for (const midi of [MIDDLE_C, MIDDLE_C + 11]) await expect(key(page, midi)).toBeInViewport({ ratio: 1 });
});

test('piano: two keys name both notes and the interval', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await home(page).tab(en['pager.piano']).click();
  await holdTogether(page, 60, 67);
  const held = intervalBetween(60, 67);
  for (const midi of [60, 67]) await expect(badge(page, midi)).toBeVisible();
  if (!held) throw new Error('Expected two different keys');
  await expect(home(page).piano.getByText(pianoIntervalName(t, held), { exact: true })).toBeVisible();
});

test('piano: the last question chip replays it after a listening round', async ({ page, seed }) => {
  await seed({ settings: { practice: 'choose', level: 1, theme: 'dark' } });
  await page.goto('/');
  const h = home(page);
  await h.start();
  await page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first().click();
  await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).click();
  await h.tab(en['pager.piano']).click();

  const chip = h.piano.getByRole('button', { name: templatePattern('piano.replayLast') });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(h.piano.getByRole('status')).not.toHaveText('');
  // The replayed keys keep a readable name in the dark theme too.
  await expect(board(page).locator('.bg-accent-key').first()).toBeAttached();
  expect(await lowestNameContrast(page)).toBeGreaterThanOrEqual(4.5);
  await h.tab(en['pager.train']).click();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  await openPiano(page);
  await expect(h.piano.getByRole('status')).toHaveText('');
  await h.tab(en['pager.train']).click();
  await h.start();
  await expect(page.getByRole('group', { name: en['answers.group'] })).toBeVisible();
});

/** The computer key that plays `midi` (A = middle C). */
function computerKey(midi: number): string {
  const entry = Object.entries(COMPUTER_CODES).find(([, offset]) => MIDDLE_C + offset === midi);
  if (!entry) throw new Error(`no computer key for ${midi}`);
  return entry[0];
}

test('piano: the computer keyboard plays the keys while the page is in view @layout', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.piano']).click();
  // The keys play only once the page is in view (the tab follows the scroll).
  await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
  const [low, high] = [MIDDLE_C, MIDDLE_C + 4];
  await page.keyboard.down(computerKey(low));
  await page.keyboard.down(computerKey(high));
  await expect(key(page, low)).toHaveClass(heldWhite);
  await expect(key(page, high)).toHaveClass(heldWhite);
  for (const midi of [low, high]) await expect(badge(page, midi)).toBeVisible();
  await expect(h.piano.getByText(t('interval.M3.name'), { exact: true })).toBeVisible();

  await page.keyboard.up(computerKey(low));
  await page.keyboard.up(computerKey(high));
  await expect(key(page, low)).not.toHaveClass(heldWhite);
  await expect(key(page, high)).not.toHaveClass(heldWhite);

  // Out of view the keys are ignored.
  await h.tab(en['pager.train']).click();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.down(computerKey(high));
  const inactiveKey = page.getByRole('tabpanel', { name: en['pager.piano'], includeHidden: true })
    .getByRole('button', { name: spokenNoteName(high, 'en'), includeHidden: true, exact: true });
  await expect(inactiveKey).not.toHaveClass(heldWhite);
  await page.keyboard.up(computerKey(high));
  await openPiano(page);
  await expect(key(page, high)).not.toHaveClass(heldWhite);
  await expect(h.piano.getByRole('status')).toHaveText('');
});

test('piano: the keyboard is one tab stop and the arrows scroll to the key they reach @layout', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.piano']).click();
  await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
  const board = h.piano.getByRole('group', { name: en['piano.keyboard'] });

  await key(page, MIDDLE_C).focus();
  await page.keyboard.press('End');
  await expect(key(page, LAST_KEY)).toBeFocused();
  await expect(key(page, LAST_KEY)).toBeInViewport();
  await page.keyboard.press('Home');
  await expect(key(page, FIRST_KEY)).toBeFocused();
  await expect(key(page, FIRST_KEY)).toBeInViewport();
  await page.keyboard.press('ArrowRight');
  await expect(key(page, FIRST_KEY + 1)).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(board.locator(':focus')).toHaveCount(0);
  await page.keyboard.press('Shift+Tab');
  await expect(key(page, FIRST_KEY + 1)).toBeFocused();
});

test('piano: choosing flats in Settings relabels the same keys and their readout', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.headerButton(en['app.settings']).click();
  const settings = page.getByRole('dialog', { name: en['settings.title'] });
  await settings.getByRole('radiogroup', { name: en['settings.noteNames'] }).getByText(en['settings.flats'], { exact: true }).click();
  await settings.getByRole('button', { name: en['settings.close'] }).click();

  await h.tab(en['pager.piano']).click();
  await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
  const sounded = h.piano.getByRole('button', { name: spokenNoteName(61, 'en', 'flat'), exact: true });
  await sounded.focus();
  await page.keyboard.press('Enter');
  await expect(h.piano.getByText(noteName(61, 'en', 'flat'), { exact: true })).toBeVisible();
  await expect(h.piano.getByText(spokenNoteName(61, 'en', 'flat'), { exact: true })).toHaveClass('sr-only');
  await expect(h.piano.getByRole('button', { name: spokenNoteName(61, 'en', 'sharp'), exact: true })).toHaveCount(0);
});

test('piano: an octave command moves the reference and keeps the new C in view @engines', async ({ page, seed }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed();
  await page.goto('/');
  await openPiano(page);
  const piano = home(page).piano;
  const up = piano.getByRole('button', { name: en['piano.octaveUp'] });
  const down = piano.getByRole('button', { name: en['piano.octaveDown'] });
  for (const [button, shortcut] of [[down, 'Z'], [up, 'X']] as const) {
    await expect(button).toHaveAttribute('aria-keyshortcuts', shortcut);
    expect(await button.boundingBox()).toMatchObject({ width: 44, height: 44 });
  }
  await up.click();
  await page.keyboard.down('KeyA');
  await expect(key(page, MIDDLE_C + 12)).toHaveClass(heldWhite);
  await page.keyboard.up('KeyA');
  await up.click();
  const c6 = key(page, MIDDLE_C + 24);
  await expect(c6).toBeInViewport({ ratio: 1 });
  await expect(keyLabel(page, MIDDLE_C + 24)).toHaveCSS('text-decoration-line', 'underline');
  await expect(keyLabel(page, MIDDLE_C + 12)).toHaveCSS('text-decoration-line', 'none');
  await expect(piano.getByRole('status').getByText(t('piano.base', { note: spokenNoteName(MIDDLE_C + 24, 'en') }))).toHaveClass('sr-only');
  await page.keyboard.press('KeyZ');
  await expect(keyLabel(page, MIDDLE_C + 12)).toHaveCSS('text-decoration-line', 'underline');
  await expect(keyLabel(page, MIDDLE_C + 24)).toHaveCSS('text-decoration-line', 'none');
});

test('piano: the reference underline is separate from keyboard focus and the pressed fill @layout @engines', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  const reference = key(page, MIDDLE_C);
  const label = keyLabel(page, MIDDLE_C);
  await expect(label).toBeInViewport();
  await expect(label).toHaveCSS('text-decoration-line', 'underline');
  await expect(label).toHaveCSS('text-decoration-thickness', '2px');
  await expect(reference).toHaveCSS('box-shadow', 'none');
  for (const nearby of [MIDDLE_C - 12, MIDDLE_C + 12]) {
    await expect(keyLabel(page, nearby)).toHaveCSS('text-decoration-line', 'none');
  }

  await reference.focus();
  await page.keyboard.press('ArrowRight');
  await expect(key(page, MIDDLE_C + 1)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(reference).toBeFocused();
  await expect(reference).toHaveCSS('outline-style', /auto|solid/);
  await expect(reference).toHaveCSS('outline-offset', '-4px');

  await page.keyboard.down('KeyA');
  await expect(reference).toHaveClass(heldWhite);
  await expect(label).toHaveCSS('text-decoration-line', 'underline');
  await expect(label).toHaveCSS('text-decoration-color', 'rgb(24, 24, 27)');
  await page.keyboard.up('KeyA');
  await expect(reference).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('piano: octave labels stay legible and touch targets respect instrument geometry @layout', async ({ page, seed }) => {
  const { whites } = buildLayout();
  const whiteMidis = new Set(whites.map(({ midi }) => midi));
  await seed({ settings: { theme: 'dark' } });
  await page.goto('/');
  await openPiano(page);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const keys = await board(page).getByRole('button').evaluateAll(buttons => buttons.map(button => {
      const { width, height } = button.getBoundingClientRect();
      return { width, height };
    }));
    expect(keys).toHaveLength(LAST_KEY - FIRST_KEY + 1);
    for (const [offset, rect] of keys.entries()) {
      expect(rect.width).toBeGreaterThanOrEqual(whiteMidis.has(FIRST_KEY + offset) ? 43 : 24);
      expect(rect.height).toBeGreaterThanOrEqual(44);
    }
  }

  const labels = board(page).locator('button > span[aria-hidden="true"]');
  await expect(labels).toHaveCount(whites.length);
  await expect(labels.first()).toHaveCSS('color', 'rgb(24, 24, 27)');
  await expect(key(page, LOWEST_BASE_C)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(keyLabel(page, MIDDLE_C)).toHaveCSS('color', 'rgb(24, 24, 27)');

  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
      await board(page).evaluate((el, position) => el.scrollTo({
        left: (el.scrollWidth - el.clientWidth) * position, behavior: 'instant',
      }), fraction);
      const largestVisiblePart = await board(page).evaluate(el => {
        const bounds = el.getBoundingClientRect();
        return Math.max(...Array.from(el.querySelectorAll('button > span[aria-hidden="true"]'), label => {
          const { left, right, width } = label.getBoundingClientRect();
          return (Math.min(bounds.right, right) - Math.max(bounds.left, left)) / width;
        }));
      });
      expect(largestVisiblePart, `${width}px at ${fraction * 100}%`).toBeGreaterThanOrEqual(width === 390 ? 1 : 0.5);
    }
  }
});

test('piano: sequential taps announce one interval and clear after release', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  await key(page, 60).tap();
  await key(page, 64).tap();
  const status = home(page).piano.getByRole('status');
  const interval = t('interval.M3.name');
  const semitones = t.plural('answers.semitone', 4);
  await expect(status.getByText(t('piano.reading', {
    low: spokenNoteName(60, 'en'), high: spokenNoteName(64, 'en'), interval: `${interval}, ${semitones}`,
  }))).toHaveClass('sr-only');
  await expect(status.getByText(interval, { exact: true })).toBeVisible();
  await expect(status).toHaveText('');
});

test('piano: a touch drag scrolls the keyboard and stays on Piano at its edge', async ({ page, seed }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed();
  await page.goto('/');
  await openPiano(page);
  await expect(board(page)).toBeInViewport({ ratio: 0.98 });
  const cdp = await page.context().newCDPSession(page);
  const bounds = await board(page).boundingBox();
  if (!bounds) throw new Error('Piano keyboard has no bounds');
  const y = bounds.y + bounds.height * 0.5;
  const drag = async () => {
    const x = Math.round(bounds.x + bounds.width - 30);
    const point = { x, y: Math.round(y) };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    for (const part of [0.03, 0.08, 0.17, 0.3, 0.47, 0.64]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove', touchPoints: [{ ...point, x: x - Math.round(bounds.width * part) }],
      });
      // Deliver the points across compositor frames so the browser recognizes a real pan.
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const scrollLeft = () => board(page).evaluate(el => el.scrollLeft);
  const before = await scrollLeft();
  await drag();
  await expect.poll(scrollLeft).toBeGreaterThan(before);
  await board(page).evaluate(el => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
  const edge = await scrollLeft();
  await drag();
  await expect(home(page).tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
  await expect.poll(scrollLeft).toBe(edge);
  await expect(home(page).piano).toBeInViewport({ ratio: 0.99 });
});

test.describe('piano scroll containment with a trackpad', () => {
  // WebKit does not expose touch drags in Playwright. In desktop mode it can exercise the same
  // native scroll chaining with horizontal wheel input.
  test.use({ isMobile: false, hasTouch: false, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('a horizontal scroll at the edge stays inside the Piano @engines', async ({ page, seed }) => {
    await seed();
    await page.goto('/');
    await openPiano(page);
    const h = home(page);
    const keyboard = board(page);
    await keyboard.hover();
    const initial = await keyboard.evaluate(el => el.scrollLeft);
    await page.mouse.wheel(120, 0);
    await expect.poll(() => keyboard.evaluate(el => el.scrollLeft)).toBeGreaterThan(initial);

    await keyboard.evaluate(el => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
    const pager = h.piano.locator('..');
    const pianoScroll = await pager.evaluate(el => el.scrollLeft);
    await page.mouse.wheel(320, 0);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(h.tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => pager.evaluate(el => el.scrollLeft)).toBe(pianoScroll);
  });
});
