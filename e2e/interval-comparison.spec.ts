import { DICTIONARIES } from '../src/test/dictionaries';
import { test, expect } from './fixtures';
import { en, OFF_PITCH, sendToBackground, waitForAppFont } from './helpers';
import { home } from './pages/home';
import { singRound } from './pages/sing';

test('compare with real audio: the keyboard shows the notes, ringed while they sound @layout @engines', async ({ page, seed }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed({ settings: { practice: 'choose', level: 1, autoPlay: false, mode: 'ascending' } });
  await page.goto('/');
  await home(page).start();
  await waitForAppFont(page);
  const legend = page.getByText(new RegExp(`^${en['keys.start']} [A-G]`));
  const lit = page.getByRole('region', { name: en['exercise.question'] }).locator('.ring-4');
  await expect(legend).toHaveCount(0);
  await page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first().click();
  await expect(legend).toBeInViewport({ ratio: 1 });
  await expect(lit).toHaveCount(0);
  const buttons = page.getByRole('group', { name: en['answers.compare'] }).getByRole('button');
  for (const button of await buttons.all()) {
    await expect(button).toBeEnabled();
    expect(await button.evaluate((b) => [b, ...b.querySelectorAll('span')].every((el) => getComputedStyle(el).opacity === '1'))).toBe(true);
  }
  const choice = buttons.last();
  await choice.click();
  await expect(choice).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('button', { name: en['exercise.next'] })).toBeFocused();
  await expect(lit).toHaveCount(1);
  await expect(lit.first()).toHaveCSS('transition-duration', '0s');
  await expect(choice).not.toHaveAttribute('aria-current');
  await expect(lit).toHaveCount(0);
  await choice.click();
  await expect(lit).toHaveCount(1);
  await sendToBackground(page);
  await expect(lit).toHaveCount(0);
  await expect(choice).not.toHaveAttribute('aria-current');
});

for (const language of ['en', 'de', 'pt'] as const) {
  test(`retry fits at 320px in ${language} @layout`, async ({ page, seed, voice }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await seed({ settings: { practice: 'sing', singLevel: 1, language } });
    await page.goto('/');
    const labels = DICTIONARIES[language];
    await page.getByRole('tabpanel', { name: labels['pager.train'] }).getByRole('button', { name: labels['start.begin'] }).click();
    const round = singRound(page, voice, language);
    await round.attempt(OFF_PITCH);
    await round.attempt((await round.readStrip()).target);
    await expect(round.next).toBeFocused();
    const retry = page.getByRole('button', { name: labels['sing.retry'], exact: true });
    await expect(retry).toHaveText(labels['sing.retry']);
    await expect(retry).toBeInViewport({ ratio: 1 });
    const box = (await retry.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(64);
    expect(await retry.evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true);
  });
}
