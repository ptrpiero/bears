import { buildLayout, COMPUTER_CODES, FIRST_KEY, intervalBetween, LAST_KEY, LOWEST_BASE_C, MIDDLE_C } from '../src/core/music/logic/piano';
import { pianoIntervalName } from '../src/core/i18n/labels';
import { noteName, spokenNoteName } from '../src/core/i18n/format';
import { createT, LANGUAGES } from '../src/core/i18n/translations';
import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { expectAtRest, en, t, templatePattern, waitForAppFont } from './helpers';
import { home } from './pages/home';

const board = (page: Page) => home(page).piano.getByRole('group', { name: en['piano.keyboard'] });
const key = (page: Page, midi: number) =>
  board(page).getByRole('button', { name: spokenNoteName(midi, 'en'), exact: true });
/** The mark on the C the computer keyboard starts from. */
const referenceMark = (page: Page, midi: number) => key(page, midi).locator('span');
const heldWhite = /(^|\s)bg-accent(\s|$)/;
/** A note's badge in the reading card. */
const badge = (page: Page, midi: number) => home(page).piano.getByRole('status').getByText(noteName(midi, 'en'), { exact: true });

/** The small drawing of the whole keyboard, whose marked window is the part in view. */
const overview = (page: Page) => home(page).piano.getByRole('slider', { name: en['piano.view'] });
const scrolled = (page: Page) => board(page).evaluate((el) => el.scrollLeft);
/** What the overview says is in view. */
const viewRange = (low: number, high: number) =>
  t('piano.viewRange', { low: spokenNoteName(low, 'en'), high: spokenNoteName(high, 'en') });

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not on screen');
  return box;
}

/** One real finger, through the browser's own touch handling: it can pan a page or be stopped from it. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = async (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    // Across frames, so that the browser recognizes a pan and the page paints each step.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };
  return {
    down: (x: number, y: number) => send('touchStart', [{ x, y }]),
    move: (x: number, y: number) => send('touchMove', [{ x, y }]),
    up: () => send('touchEnd', []),
  };
}

/** The page is a deferred view: its tab can be selected before the keys, and what listens to them, are there. */
async function openPiano(page: Page): Promise<void> {
  const tab = home(page).tab(en['pager.piano']);
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(key(page, MIDDLE_C)).toBeVisible();
  await expectAtRest(home(page).piano);
}

/** The middle of the part of a key that shows: low on a white key, high on a black one. */
async function pointOn(page: Page, midi: number) {
  const { x, y, width, height } = await boxOf(key(page, midi));
  const black = !buildLayout(midi, midi).whites.length;
  return { x: x + width / 2, y: y + height * (black ? 0.5 : 0.8) };
}

/** Two fingers down at once (Playwright's touchscreen taps one point at a time). */
async function holdTogether(page: Page, a: number, b: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const points = [await pointOn(page, a), await pointOn(page, b)].map((point, id) => ({ ...point, id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points.slice(0, 1) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
}

/** The contrast between the reference mark and its own edge, the only colour it touches. */
const markContrast = (page: Page, midi: number): Promise<number> =>
  referenceMark(page, midi).evaluate((mark) => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!pen) throw new Error('no canvas');
    const luminance = (color: string): number => {
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const { backgroundColor, borderTopColor } = getComputedStyle(mark);
    const [low = 0, high = 0] = [backgroundColor, borderTopColor].map(luminance).sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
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
  await openPiano(page);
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
  await openPiano(page);

  const chip = h.piano.getByRole('button', { name: templatePattern('piano.replayLast') });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(h.piano.getByRole('status')).not.toHaveText('');
  await expect(board(page).locator('button.bg-accent-key')).toHaveCount(1);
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
  await openPiano(page);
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
  await openPiano(page);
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
  await expect(referenceMark(page, MIDDLE_C + 24)).toBeVisible();
  await expect(referenceMark(page, MIDDLE_C + 12)).toHaveCount(0);
  await expect(piano.getByRole('status').getByText(t('piano.base', { note: spokenNoteName(MIDDLE_C + 24, 'en') }))).toHaveClass('sr-only');
  await page.keyboard.press('KeyZ');
  await expect(referenceMark(page, MIDDLE_C + 12)).toBeVisible();
  await expect(referenceMark(page, MIDDLE_C + 24)).toHaveCount(0);
});

test('piano: a mark shows the reference C once a computer keyboard is used, on touch @engines', async ({ page, seed, hasTouch }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  const reference = key(page, MIDDLE_C);
  const mark = referenceMark(page, MIDDLE_C);
  // Fingers do not need it: nothing is drawn on the keys (Firefox runs here with a mouse).
  if (hasTouch) {
    await reference.tap();
    await expect(badge(page, MIDDLE_C)).toBeVisible();
    await expect(mark).toBeHidden();
  }

  await page.keyboard.down('KeyA');
  await expect(reference).toHaveClass(heldWhite);
  await expect(mark).toBeVisible();
  await page.keyboard.up('KeyA');
  await expect(mark).toBeVisible();
  for (const nearby of [MIDDLE_C - 12, MIDDLE_C + 12]) await expect(referenceMark(page, nearby)).toHaveCount(0);
});

test.describe('piano with a mouse', () => {
  test.use({ isMobile: false, hasTouch: false });

  for (const theme of ['light', 'dark'] as const) {
    test(`piano: the reference mark shows at once and stands out from its key, ${theme}`, async ({ page, seed }) => {
      await seed({ settings: { theme } });
      await page.goto('/');
      await openPiano(page);
      const reference = key(page, MIDDLE_C);
      await expect(referenceMark(page, MIDDLE_C)).toBeVisible();
      expect(await markContrast(page, MIDDLE_C)).toBeGreaterThanOrEqual(3);

      await reference.hover();
      await page.mouse.down();
      await expect(reference).toHaveClass(heldWhite);
      await expect(referenceMark(page, MIDDLE_C)).toBeVisible();
      expect(await markContrast(page, MIDDLE_C)).toBeGreaterThanOrEqual(3);
      await page.mouse.up();
    });
  }
});

test('piano: a mouse with its button down slides over the keys, and leaves the view where it is @layout @engines', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  // The first key is half out of view: neither the press nor the focus may bring it in.
  const first = await boxOf(key(page, MIDDLE_C));
  const edge = (await boxOf(board(page))).x;
  await board(page).evaluate((el, left) => el.scrollBy({ left, behavior: 'instant' }), first.x + first.width / 2 - edge);
  const before = await scrolled(page);
  const bounds = await boxOf(board(page));
  const held = board(page).locator('button.bg-accent');
  const y = (await pointOn(page, MIDDLE_C)).y;
  await page.mouse.move(bounds.x + 8, y);
  await page.mouse.down();
  await expect(key(page, MIDDLE_C)).toHaveClass(heldWhite);
  for (const midi of [62, 63, 64, 66, 65]) {
    const point = await pointOn(page, midi);
    await page.mouse.move(point.x, point.y);
    await expect(key(page, midi)).toHaveClass(heldWhite);
    await expect(held).toHaveCount(1);
  }
  await page.mouse.up();
  await expect(held).toHaveCount(0);
  await expect(key(page, 65)).toHaveAttribute('tabindex', '0');
  // Without the button the mouse plays nothing.
  const point = await pointOn(page, 62);
  await page.mouse.move(point.x, point.y);
  await expect(held).toHaveCount(0);
  expect(await scrolled(page)).toBe(before);
  // The keyboard goes on from the last key: it is still one tab stop.
  await page.keyboard.press('Tab');
  await expect(board(page).locator(':focus')).toHaveCount(0);
});

test('piano: the focus outline is inside the key and apart from the pressed fill @layout @engines', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  const reference = key(page, MIDDLE_C);
  await expect(reference).toHaveCSS('box-shadow', 'none');
  await reference.focus();
  await page.keyboard.press('ArrowRight');
  await expect(key(page, MIDDLE_C + 1)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(reference).toBeFocused();
  await expect(reference).toHaveCSS('outline-style', /auto|solid/);
  await expect(reference).toHaveCSS('outline-offset', '-4px');

  await page.keyboard.down('KeyA');
  await expect(reference).toHaveClass(heldWhite);
  await page.keyboard.up('KeyA');
  await expect(reference).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('piano: the keys show no names and touch targets respect instrument geometry @layout', async ({ page, seed }) => {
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

  await expect(board(page)).toHaveText('');
  await expect(key(page, LOWEST_BASE_C)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('piano: with forced colours the white keys stay apart and a held key stands out', async ({ page, seed }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await seed();
  await page.goto('/');
  await openPiano(page);
  const key = page.getByRole('button', { name: spokenNoteName(MIDDLE_C, 'en'), exact: true });
  await expect(key).not.toHaveCSS('border-right-width', '0px');
  const fill = await key.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.keyboard.down('a');
  await expect(key).not.toHaveCSS('background-color', fill);
  await page.keyboard.up('a');
  await expect(key).toHaveCSS('background-color', fill);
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

test('piano: a finger slides over the keys and plays them, without a scroll or a change of page @layout', async ({ page, seed, hasTouch }) => {
  test.skip(!hasTouch, 'touch only');
  await seed();
  await page.goto('/');
  await openPiano(page);
  const pager = home(page).piano.locator('..');
  await expect(home(page).piano).toBeInViewport({ ratio: 0.99 });
  const at = async () => [await scrolled(page), await pager.evaluate((el) => el.scrollLeft)];
  const before = await at();
  const held = board(page).locator('button.bg-accent');
  const touch = await finger(page);
  const start = await pointOn(page, MIDDLE_C);
  await touch.down(start.x, start.y);
  // White and black keys, there and back, further than a pan or a swipe between pages needs.
  for (const midi of [62, 64, 65, 67, 69, 70, 68, 66, 63, 61, 62, 60]) {
    const { x, y } = await pointOn(page, midi);
    await touch.move(x, y);
    await expect(key(page, midi)).toHaveClass(heldWhite);
    await expect(held).toHaveCount(1);
  }
  // Off the keys it holds none, and it plays again when it comes back.
  const bounds = await boxOf(board(page));
  await touch.move(start.x, bounds.y - 20);
  await expect(held).toHaveCount(0);
  await touch.move(start.x, start.y);
  await expect(key(page, MIDDLE_C)).toHaveClass(heldWhite);
  await touch.up();
  await expect(held).toHaveCount(0);
  expect(await at()).toEqual(before);
  await expect(home(page).tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
});

test('piano: a click made by a program plays its key', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  // As voice control does: a pointer that the browser does not know, without coordinates.
  const pressed = key(page, MIDDLE_C + 2);
  for (const type of ['pointerdown', 'pointerup']) await pressed.dispatchEvent(type, { pointerId: 99, pointerType: 'mouse', button: 0 });
  await pressed.dispatchEvent('click', { detail: 1 });
  await expect(badge(page, MIDDLE_C + 2)).toBeVisible();
  await expect(pressed).not.toHaveClass(heldWhite);
});

test('piano: a slide off the end of the keyboard stays on Piano', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  await board(page).evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
  const edge = await scrolled(page);
  const bounds = await boxOf(board(page));
  const y = bounds.y + bounds.height * 0.8;
  const touch = await finger(page);
  await touch.down(bounds.x + bounds.width - 30, y);
  await expect(key(page, LAST_KEY)).toHaveClass(heldWhite);
  for (const part of [0.9, 0.7, 0.5, 0.3, 0.1]) await touch.move(bounds.x + bounds.width * part, y);
  await touch.move(1, y);
  await expect(board(page).locator('button.bg-accent')).toHaveCount(0);
  await touch.up();
  expect(await scrolled(page)).toBe(edge);
  await expect(home(page).piano).toBeInViewport({ ratio: 0.99 });
  await expect(home(page).tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
});

test('piano: a finger drags the overview and the keys follow it, without a change of page @layout', async ({ page, seed, hasTouch }) => {
  test.skip(!hasTouch, 'touch only');
  await seed();
  await page.goto('/');
  await openPiano(page);
  const pager = home(page).piano.locator('..');
  await expect(home(page).piano).toBeInViewport({ ratio: 0.99 });
  const pagerAt = await pager.evaluate((el) => el.scrollLeft);
  const track = await boxOf(overview(page));
  expect(track.height).toBeGreaterThanOrEqual(44);
  const mark = overview(page).locator('span');
  const start = await boxOf(mark);
  const width = await board(page).evaluate((el) => el.scrollWidth);
  const from = await scrolled(page);
  const x = start.x + start.width / 2;
  const y = track.y + 4;

  const touch = await finger(page);
  await touch.down(x, y);
  expect(await scrolled(page)).toBeCloseTo(from, 0);
  // Both ways, further than a swipe between pages needs. At every step the keys are already where the finger is.
  const room = Math.min(start.x - track.x, track.x + track.width - start.x - start.width) - 2;
  for (const part of [-0.2, -0.6, -1, -0.4, 0.3, 0.7, 1, 0.5]) {
    const by = room * part;
    await touch.move(x + by, y);
    expect(Math.abs((await scrolled(page)) - (from + (by / track.width) * width))).toBeLessThan(2);
    expect(Math.abs((await boxOf(mark)).x - (start.x + by))).toBeLessThan(1);
  }
  // Past the end, where a swipe would go to another page.
  for (const beyond of [30, 90, 200]) await touch.move(track.x - beyond, y);
  await touch.up();
  expect(await scrolled(page)).toBe(0);
  await expect(key(page, FIRST_KEY)).toBeInViewport({ ratio: 1 });
  expect(await pager.evaluate((el) => el.scrollLeft)).toBe(pagerAt);
  await expect(home(page).tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
});

test('piano: a press outside the marked window brings those keys, and the finger goes on from there', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  const track = await boxOf(overview(page));
  const mark = overview(page).locator('span');
  const y = track.y + track.height / 2;
  const touch = await finger(page);
  const centre = async () => {
    const { x, width } = await boxOf(mark);
    return x + width / 2;
  };
  const x = track.x + track.width * 0.25;
  await touch.down(x, y);
  expect(Math.abs((await centre()) - x)).toBeLessThan(1);
  await touch.move(x + 30, y);
  expect(Math.abs((await centre()) - x - 30)).toBeLessThan(1);
  await touch.up();
  // An octave button still goes from the reference C, which the overview left where it was.
  await home(page).piano.getByRole('button', { name: en['piano.octaveUp'] }).click();
  await expect(key(page, MIDDLE_C + 12)).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('KeyA');
  await expect(badge(page, MIDDLE_C + 12)).toBeVisible();
});

test('piano: the overview moves the view with a mouse and with the keyboard @layout @engines', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await openPiano(page);
  const slider = overview(page);
  const now = async () => Number(await slider.getAttribute('aria-valuenow'));
  const track = await boxOf(slider);
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width * 0.5, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.3, y);
  await page.mouse.move(track.x - 20, y);
  await page.mouse.up();
  await expect(key(page, FIRST_KEY)).toBeInViewport({ ratio: 1 });
  await expect(slider).toHaveAttribute('aria-valuenow', '0');

  await slider.focus();
  await page.keyboard.press('End');
  await expect(key(page, LAST_KEY)).toBeInViewport({ ratio: 0.9 });
  await expect.poll(now).toBe(Number(await slider.getAttribute('aria-valuemax')));
  await page.keyboard.press('Home');
  await expect.poll(now).toBe(0);
  await page.keyboard.press('PageUp');
  await expect.poll(now).toBe(7);
  await page.keyboard.press('ArrowRight');
  await expect.poll(now).toBe(8);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('PageDown');
  await expect.poll(now).toBe(0);
  await expect(slider).toBeFocused();
  await expect(home(page).piano.getByRole('status')).toHaveText('');
  await expect(home(page).tab(en['pager.piano'])).toHaveAttribute('aria-selected', 'true');
});

test('piano: Tab goes from the overview into the keys it shows, without scrolling them away', async ({ page, seed }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed();
  await page.goto('/');
  await openPiano(page);
  const slider = overview(page);
  await slider.focus();
  await page.keyboard.press('End');
  await expect.poll(async () => Number(await slider.getAttribute('aria-valuenow'))).toBe(Number(await slider.getAttribute('aria-valuemax')));
  const shown = await slider.getAttribute('aria-valuetext');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const focused = page.locator(':focus');
  // A key counts as in view from half of its width.
  await expect(focused).toBeInViewport({ ratio: 0.5 });
  expect(t('piano.viewRange', { low: await focused.getAttribute('aria-label') ?? '', high: spokenNoteName(LAST_KEY, 'en') })).toBe(shown);
  await expect(slider).toHaveAttribute('aria-valuetext', shown ?? '');
});

test('piano: the overview says which keys are in view', async ({ page, seed }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed();
  await page.goto('/');
  await openPiano(page);
  await expect(overview(page)).toHaveAttribute('aria-valuetext', viewRange(MIDDLE_C, MIDDLE_C + 12));
});

for (const language of LANGUAGES) {
  const tl = createT(language);
  test(`piano: the overview and its hint fit on a small phone, ${language}`, async ({ page, seed }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await seed({ settings: { language, practice: 'choose', level: 1 } });
    await page.goto('/');
    await waitForAppFont(page);
    const piano = page.getByRole('tabpanel', { name: tl('pager.piano') });
    const slider = piano.getByRole('slider', { name: tl('piano.view') });
    const hint = piano.getByText(tl('piano.more'), { exact: true });
    const lines = async () => Math.round((await boxOf(hint)).height / 16);

    await page.getByRole('tab', { name: tl('pager.piano') }).click();
    await expect(slider).toBeInViewport({ ratio: 1 });
    expect((await boxOf(slider)).height).toBeGreaterThanOrEqual(44);
    await expect(hint).toBeInViewport({ ratio: 1 });
    expect(await lines()).toBe(1);

    // Beside the chip of the last question the hint takes two lines at most: no taller than the chip.
    await page.getByRole('tab', { name: tl('pager.train') }).click();
    await page.getByRole('tabpanel', { name: tl('pager.train') }).getByRole('button', { name: tl('start.begin') }).click();
    await page.getByRole('group', { name: tl('answers.group') }).getByRole('button').first().click();
    await page.getByRole('button', { name: tl('app.homeLabel'), exact: true }).click();
    await page.getByRole('tab', { name: tl('pager.piano') }).click();
    await expect(piano.getByText(tl('piano.lastQuestion'), { exact: true })).toBeInViewport({ ratio: 1 });
    await expect(slider).toBeInViewport({ ratio: 1 });
    expect(await lines()).toBeLessThanOrEqual(2);
  });
}

for (const language of LANGUAGES) {
  const tl = createT(language);
  test(`piano: the longest readings fit their card on a small phone, and the keys stay under the finger, ${language}`, async ({ page, seed }) => {
    await seed({ settings: { language, practice: 'choose', level: 1 } });
    await page.goto('/');
    await waitForAppFont(page);
    await page.getByRole('tabpanel', { name: tl('pager.train') }).getByRole('button', { name: tl('start.begin') }).click();
    await page.getByRole('group', { name: tl('answers.group') }).getByRole('button').first().click();
    await page.getByRole('button', { name: tl('app.homeLabel'), exact: true }).click();
    await page.getByRole('tab', { name: tl('pager.piano') }).click();
    const piano = page.getByRole('tabpanel', { name: tl('pager.piano') });
    const status = piano.getByRole('status');
    const replay = piano.getByRole('button', { name: templatePattern('piano.replayLast', false, language) });

    // The four intervals with the longest names, and the shortest.
    const nameLength = (semitones: number) => {
      const interval = intervalBetween(MIDDLE_C, MIDDLE_C + semitones);
      return interval ? pianoIntervalName(tl, interval).length : 0;
    };
    const byLength = Array.from({ length: 24 }, (_, i) => i + 1).sort((a, b) => nameLength(b) - nameLength(a));
    const intervals = [...byLength.slice(0, 4), ...byLength.slice(-1)];

    for (const [width, height] of [[568, 320], [667, 375], [320, 568], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await expect(replay).toBeInViewport({ ratio: 1 });
      const keys = piano.getByRole('group', { name: tl('piano.keyboard') });
      const top = (await boxOf(keys)).y;
      for (const semitones of intervals) {
        const size = `${semitones} semitones at ${width}x${height}`;
        // From A, and past an octave with X in between.
        const wide = semitones > 12;
        const code = computerKey(MIDDLE_C + semitones - (wide ? 12 : 0));
        await page.keyboard.down('KeyA');
        if (wide) await page.keyboard.press('KeyX');
        await page.keyboard.down(code);
        await expect(status.getByText(noteName(MIDDLE_C + semitones, language), { exact: true })).toBeVisible();
        expect((await boxOf(keys)).y, size).toBeCloseTo(top, 0);
        expect(await piano.evaluate((el) => el.scrollHeight - el.clientHeight), size).toBeLessThanOrEqual(0);
        // The words of the reading stay inside the card.
        const outside = await status.evaluate((el) => {
          const card = el.parentElement?.getBoundingClientRect();
          const words = document.createRange();
          words.selectNodeContents(el.querySelector('[aria-hidden]') ?? el);
          const { right, bottom, top } = words.getBoundingClientRect();
          return card ? Math.max(right - card.right, bottom - card.bottom, card.top - top) : 0;
        });
        expect(outside, size).toBeLessThanOrEqual(0);
        await page.keyboard.up(code);
        if (wide) await page.keyboard.press('KeyZ');
        await page.keyboard.up('KeyA');
      }
    }
  });
}

test('piano: with forced colours the window of the overview keeps its outline', async ({ page, seed }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await seed();
  await page.goto('/');
  await openPiano(page);
  const mark = overview(page).locator('span');
  await expect(mark).toHaveCSS('border-top-width', '2px');
  const colors = await mark.evaluate((el) => {
    const { borderTopColor, backgroundColor } = getComputedStyle(el);
    return [borderTopColor, backgroundColor];
  });
  expect(colors[0]).not.toBe(colors[1]);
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
