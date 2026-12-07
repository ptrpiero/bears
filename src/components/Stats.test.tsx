import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Attempt } from '../logic/stats';
import { loadAdaptive, loadSettings, loadStats } from '../storage';
import { dialog, headerButton, renderApp } from '../test/app';
import { en, t } from '../test/i18n';
import { seedAdaptive, seedSettings, seedStats, TEST_NOW } from '../test/seed';

const choose = (intervalId: Attempt['intervalId'], correct: boolean): Attempt => ({
  practice: 'choose',
  intervalId,
  correct,
  date: TEST_NOW,
});

/** Major third: 4 of 5 right; perfect fifth: 1 of 2. */
const ATTEMPTS: Attempt[] = [
  ...[true, true, true, true, false].map((c) => choose('M3', c)),
  choose('P5', true),
  choose('P5', false),
];

function seed() {
  const settings = seedSettings({ practice: 'choose', palette: 'lime' });
  seedStats(ATTEMPTS);
  seedAdaptive('choose', [{ intervalId: 'M3', direction: 'ascending' }]);
  return settings;
}

async function openStats() {
  const view = renderApp();
  await view.user.click(headerButton(en['stats.open']));
  return { ...view, sheet: within(dialog(en['stats.title'])) };
}

describe('statistics', () => {
  it('shows the totals and the per-interval scores of the seeded history', async () => {
    seed();
    const { sheet } = await openStats();
    expect(within(sheet.getByText(en['stats.answers']).parentElement as HTMLElement).getByText('7')).toBeInTheDocument();
    expect(within(sheet.getByText(en['stats.accuracy']).parentElement as HTMLElement).getByText('71%')).toBeInTheDocument();
    expect(
      sheet.getByRole('listitem', { name: t('stats.intervalValue', { name: t('interval.M3.name'), correct: 4, n: 5 }) }),
    ).toHaveTextContent('80%');
    expect(
      sheet.getByRole('listitem', { name: t('stats.intervalValue', { name: t('interval.P5.name'), correct: 1, n: 2 }) }),
    ).toHaveTextContent('50%');
  });

  it('reset asks for confirmation: cancel keeps the data', async () => {
    seed();
    const { user, sheet } = await openStats();
    await user.click(sheet.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetCancel'] }));
    expect(screen.queryByRole('dialog', { name: en['stats.resetConfirm'] })).not.toBeInTheDocument();
    expect(Object.keys(loadStats().days)).toHaveLength(1);
    expect(Object.keys(loadAdaptive().items)).toHaveLength(1);
    expect(sheet.getByText('7')).toBeInTheDocument();
  });

  it('confirming clears statistics and adaptive scores but not the settings', async () => {
    const settings = seed();
    const { user, sheet } = await openStats();
    await user.click(sheet.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));

    expect(loadStats().days).toEqual({});
    expect(loadAdaptive().items).toEqual({});
    expect(loadSettings()).toEqual(settings);
    expect(sheet.getAllByText(en['stats.empty']).length).toBeGreaterThan(0);
    expect(sheet.queryByRole('button', { name: en['stats.reset'] })).not.toBeInTheDocument();
  });
});
