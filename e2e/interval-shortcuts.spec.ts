import { test, expect } from './fixtures';
import { bringToForeground, en, escapeRegExp, sendToBackground } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

test('a comparison plays without leaving Next and a second Enter replays', async ({ page, seed }) => {
  await seed({ settings: { practice: 'choose', level: 1 } });
  await page.goto('/');
  await home(page).start();
  const replay = page.getByRole('button', { name: new RegExp(escapeRegExp(en['exercise.replay'])) });
  await expect(replay).toBeFocused();
  await page.keyboard.press('2');
  const buttons = page.getByRole('group', { name: en['answers.compare'] }).getByRole('button');
  await page.keyboard.press('1');
  await expect(buttons.first()).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeFocused();
  await buttons.last().click();
  await expect(buttons.last()).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeFocused();
  await sendToBackground(page);
  await expect(buttons.last()).not.toHaveAttribute('aria-current', 'true');
  await bringToForeground(page);
  await page.keyboard.press('Enter');
  await expect(replay).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(replay).toBeFocused();
});

for (const autoPlay of [true, false]) {
  test(`singing keeps keyboard focus through recording and skip (autoPlay ${autoPlay})`, async ({ page, seed, voice }) => {
    await seed({ settings: { practice: 'sing', autoPlay } });
    await page.goto('/');
    await home(page).start();
    const round = singRound(page, voice);
    const reference = page.getByRole('button', { name: new RegExp(escapeRegExp(en['sing.listen'])) });
    await expect(reference).toBeFocused();
    await expect(round.record).toBeEnabled();
    await page.keyboard.press('r');
    await expect(round.stop).toBeFocused();
    await page.keyboard.press('r');
    await expect(round.record).toBeVisible();
    await page.keyboard.press('n');
    await expect(reference).toBeFocused();
  });
}
