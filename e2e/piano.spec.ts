import { COMPUTER_KEYS, FIRST_KEY, intervalBetween, LAST_KEY, MIDDLE_C } from '../src/logic/piano';
import { noteName, spokenNoteName } from '../src/i18n/format';
import { test, expect, type Page } from './fixtures';
import { en, t, templatePattern } from './helpers';
import { home } from './pages/home';

const key = (page: Page, midi: number) =>
  home(page).piano.getByRole('group', { name: en['piano.keyboard'] }).getByRole('button', { name: spokenNoteName(midi, 'en'), exact: true });

/** Two fingers down at once (Playwright's touchscreen taps one point at a time). */
async function holdTogether(page: Page, a: number, b: number): Promise<void> {
  for (const midi of [a, b]) {
    await key(page, midi).dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: midi === a, button: 0 });
  }
}

test('piano: two keys name both notes and the interval', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  await home(page).tab(en['pager.piano']).click();
  await holdTogether(page, 60, 67);
  const held = intervalBetween(60, 67);
  await expect(home(page).piano.getByText(`${noteName(60, 'en')}${en['piano.rangeSep']}${noteName(67, 'en')}`)).toBeVisible();
  await expect(home(page).piano.getByText(t(`interval.${held?.intervalId ?? 'P5'}.name`), { exact: true })).toBeVisible();
});

test('piano: the last question chip replays it after a listening round', async ({ page, seed }) => {
  await seed({ settings: { practice: 'choose', level: 1 } });
  await page.goto('/');
  const h = home(page);
  await h.start();
  await page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first().click();
  await page.getByRole('button', { name: en['exercise.home'], exact: true }).click();
  await h.tab(en['pager.piano']).click();

  const chip = h.piano.getByRole('button', { name: templatePattern('piano.replayLast') });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(h.piano.getByText(/^\S+ – \S+$/)).toBeVisible();
});

/** The computer key that plays `midi` (A = middle C). */
function computerKey(midi: number): string {
  const entry = Object.entries(COMPUTER_KEYS).find(([, offset]) => MIDDLE_C + offset === midi);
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
  await expect(key(page, low)).toHaveAttribute('aria-pressed', 'true');
  await expect(key(page, high)).toHaveAttribute('aria-pressed', 'true');
  await expect(h.piano.getByText(`${noteName(low, 'en')}${en['piano.rangeSep']}${noteName(high, 'en')}`)).toBeVisible();
  await expect(h.piano.getByText(t('interval.M3.name'), { exact: true })).toBeVisible();

  await page.keyboard.up(computerKey(low));
  await page.keyboard.up(computerKey(high));
  await expect(key(page, low)).toHaveAttribute('aria-pressed', 'false');
  await expect(key(page, high)).toHaveAttribute('aria-pressed', 'false');

  // Out of view the keys are ignored.
  await h.tab(en['pager.train']).click();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.down(computerKey(high));
  await expect(key(page, high)).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.up(computerKey(high));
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
