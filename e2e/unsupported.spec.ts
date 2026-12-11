import { test, expect } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

/** A browser without microphone input (no navigator.mediaDevices). */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'mediaDevices', { configurable: true, get: () => undefined });
  });
});

test('without microphone support singing and the tuner say so and the rest works', async ({ page, seed }) => {
  await seed({ settings: { practice: 'sing' } });
  await page.goto('/');
  const h = home(page);
  await expect(h.training.getByRole('alert')).toHaveText(en['sing.micUnsupported']);

  await h.tab(en['pager.tuner']).click();
  await expect(h.tuner.getByRole('alert')).toHaveText(en['sing.micUnsupported']);
  await expect(h.tuner.getByRole('button', { name: en['tuner.start'] })).toBeDisabled();

  await h.tab(en['pager.train']).click();
  await h.training.getByRole('button', { name: en['practice.choose'] }).click();
  await expect(h.training.getByRole('alert')).toHaveCount(0);
  await h.start();
  await expect(page.getByRole('group', { name: en['answers.group'] }).getByRole('button').first()).toBeEnabled();
});

test('without microphone support the onboarding does not offer the range check', async ({ page, seed }) => {
  await seed({ settings: { onboarded: false } });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeVisible();
  await expect(page.getByRole('button', { name: en['onboarding.measure'] })).toHaveCount(0);
});

test('without microphone support the Degrees page says so in Sing', async ({ page, seed }) => {
  await seed({ features: { degrees: true }, functional: { practice: 'sing' } });
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.degrees']).click();
  await expect(h.degrees.getByRole('alert')).toHaveText(en['sing.micUnsupported']);
  await h.degrees.getByRole('button', { name: en['practice.choose'], exact: true }).click();
  await expect(h.degrees.getByRole('alert')).toHaveCount(0);
});
