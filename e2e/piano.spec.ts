import { intervalBetween } from '../src/logic/piano';
import { noteName } from '../src/logic/singing';
import { test, expect, type Page } from './fixtures';
import { en, t, templatePattern } from './helpers';
import { home } from './pages/home';

const key = (page: Page, midi: number) =>
  home(page).piano.getByRole('group', { name: en['piano.keyboard'] }).getByRole('button', { name: noteName(midi, 'en'), exact: true });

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
  await expect(home(page).piano.getByText(`${noteName(60, 'en')} – ${noteName(67, 'en')}`)).toBeVisible();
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
