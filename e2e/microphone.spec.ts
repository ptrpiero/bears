import { test, expect } from './fixtures';
import { bringToForeground, en, OFF_PITCH, sendToBackground, openVoiceStep } from './helpers';
import { degreesSing, openDegrees } from './pages/degrees';
import { home } from './pages/home';
import { singRound } from './pages/sing';

test('Back from a singing exercise stops capture and restores Training', async ({ page, seed, voice }) => {
  await seed({ settings: { practice: 'sing' } });
  await page.goto('/');
  const h = home(page);
  await h.start();
  await expect.poll(() => voice.liveTracks()).toBe(1);
  await page.goBack();
  await expect(h.startButton).toBeVisible();
  await expect.poll(() => voice.liveTracks()).toBe(0);
});

// Regression (#49): a stop while the permission prompt is still open (getUserMedia pending) used to
// leave the microphone on once the permission arrived, with no way to turn it off.
test.describe('microphone stopped while the permission is pending', () => {
  test('tuner: leaving the page', async ({ page, seed, voice }) => {
    await seed();
    await page.goto('/');
    const h = home(page);
    await voice.holdPermission();
    await h.tab(en['pager.tuner']).click();
    await expect(h.tab(en['pager.tuner'])).toHaveAttribute('aria-selected', 'true');
    await h.tuner.getByRole('button', { name: en['tuner.startLabel'] }).click();
    await expect.poll(() => voice.pendingRequests()).toBe(1);

    await h.tab(en['pager.train']).click();
    await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    await voice.grant();
    await expect.poll(() => voice.trackState()).toBe('ended');
    expect(await voice.liveTracks()).toBe(0);

    await h.tab(en['pager.tuner']).click();
    await expect(h.tuner.getByRole('button', { name: en['tuner.startLabel'] })).toBeVisible();
    await expect(h.tuner.getByRole('button', { name: en['tuner.stop'] })).toHaveCount(0);
  });

  test('singing: back to the start screen', async ({ page, seed, voice }) => {
    await seed({ settings: { practice: 'sing' } });
    await page.goto('/');
    await voice.holdPermission();
    await home(page).start();
    await expect(page.getByRole('status').filter({ hasText: en['sing.micRequesting'] })).toHaveText(en['sing.micRequesting']);
    await expect(page.locator('p[aria-hidden="true"]').filter({ hasText: en['sing.micRequesting'] })).toBeVisible();

    await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).click();
    await expect(home(page).startButton).toBeVisible();
    await voice.grant();
    await expect.poll(() => voice.trackState()).toBe('ended');
    expect(await voice.liveTracks()).toBe(0);
  });

  test('Degrees singing: back to the Degrees page', async ({ page, seed, voice }) => {
    await seed({ functional: { practice: 'sing' } });
    await page.goto('/');
    const degrees = await openDegrees(page);
    await voice.holdPermission();
    await degrees.start.click();
    await expect.poll(() => voice.pendingRequests()).toBe(1);

    await degreesSing(page, voice).home.click();
    await expect(home(page).degreesChoice).toBeChecked();
    await expect(degrees.start).toBeVisible();
    await voice.grant();
    await expect.poll(() => voice.trackState()).toBe('ended');
    expect(await voice.liveTracks()).toBe(0);
  });

  test('singing: the app goes to the background, then recording works again', async ({ page, seed, voice }) => {
    await seed({ settings: { practice: 'sing' } });
    await page.goto('/');
    await voice.holdPermission();
    await home(page).start();
    await expect.poll(() => voice.pendingRequests()).toBe(1);

    await sendToBackground(page);
    await voice.grant();
    await expect.poll(() => voice.trackState()).toBe('ended');
    expect(await voice.liveTracks()).toBe(0);
    await bringToForeground(page);

    const round = singRound(page, voice);
    await round.attempt(OFF_PITCH);
    await expect(round.strip).toBeVisible();
    expect(await voice.liveTracks()).toBe(1);
  });

  test('singing: permission arriving after Skip leaves the new round ready to record', async ({ page, seed, voice }) => {
    await seed({ settings: { practice: 'sing' } });
    await page.goto('/');
    await home(page).start();
    await expect.poll(() => voice.trackState()).toBe('live');
    await sendToBackground(page);
    await expect.poll(() => voice.trackState()).toBe('ended');
    await bringToForeground(page);

    const round = singRound(page, voice);
    await voice.holdPermission();
    await round.record.click();
    await expect.poll(() => voice.pendingRequests()).toBe(1);
    await page.getByRole('button', { name: en['exercise.skip'] }).click();
    await voice.grant();
    await expect(round.record).toBeEnabled();
    await expect(round.stop).toHaveCount(0);
    expect(await voice.liveTracks()).toBe(1);
    await round.attempt(OFF_PITCH);
    await expect(round.result('sing.miss')).toBeVisible();
  });

  test('onboarding: skipping the range check', async ({ page, seed, voice }) => {
    await seed({ settings: { onboarded: false } });
    await page.goto('/');
    await openVoiceStep(page);
    await voice.holdPermission();
    await page.getByRole('button', { name: en['onboarding.measure'] }).click();
    await expect.poll(() => voice.pendingRequests()).toBe(1);

    await page.getByRole('button', { name: en['onboarding.skip'] }).click();
    await voice.grant();
    await expect.poll(() => voice.trackState()).toBe('ended');
    expect(await voice.liveTracks()).toBe(0);
  });
});
