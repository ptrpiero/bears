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

const sing = (intervalId: Attempt['intervalId'], points: 0 | 1 | 2 | 3): Attempt => ({
  practice: 'sing',
  intervalId,
  points,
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

/** The day labels of the statistics sheet. */
const shortDate = (date: Date) => new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(date);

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

  it('switches to the singing statistics, scored in stars', async () => {
    seedSettings({ practice: 'choose' });
    seedStats([
      ...ATTEMPTS,
      sing('M2', 3),
      sing('M2', 1),
      sing('P5', 0),
    ]);
    const { user, sheet } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['practice.sing'] }));
    expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
    expect(within(sheet.getByText(en['stats.answers']).parentElement as HTMLElement).getByText('3')).toBeInTheDocument();
    // 4 stars of 9.
    expect(within(sheet.getByText(en['stats.score']).parentElement as HTMLElement).getByText('44%')).toBeInTheDocument();
    expect(
      sheet.getByRole('listitem', { name: t('stats.intervalValue.sing', { name: t('interval.M2.name'), points: 4, max: 6 }) }),
    ).toBeInTheDocument();
    expect(sheet.queryByRole('listitem', { name: new RegExp(t('interval.M3.name')) })).not.toBeInTheDocument();
  });

  it('opens on the practice of the settings, with nothing to show for an unused one', async () => {
    seedSettings({ practice: 'sing' });
    seedStats(ATTEMPTS);
    const { sheet } = await openStats();
    expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
    expect(sheet.getByText(en['stats.empty'])).toBeInTheDocument();
    expect(sheet.queryByRole('table')).not.toBeInTheDocument();
  });

  it('the best day shows its points and date, and "Today" once today matches it', async () => {
    seedSettings({ practice: 'choose' });
    const earlier = new Date(TEST_NOW.getFullYear(), TEST_NOW.getMonth(), TEST_NOW.getDate() - 3, 12);
    const onEarlier = (correct: boolean): Attempt => ({ ...choose('M3', correct), date: earlier });
    seedStats([onEarlier(true), onEarlier(true), onEarlier(true), onEarlier(false), choose('P5', true)]);
    const { sheet, unmount } = await openStats();
    const bestTile = () => sheet.getByText(en['stats.bestDay']).parentElement as HTMLElement;
    const earlierLabel = shortDate(earlier);
    expect(within(bestTile()).getByLabelText(t('stats.correct.choose', { n: 3 }))).toBeInTheDocument();
    expect(within(bestTile()).getByText(earlierLabel)).toBeInTheDocument();

    // The chart table is cumulative: 3 right that day, 4 by today.
    const table = within(sheet.getByRole('table', { name: en['stats.month'] }));
    expect(table.getByRole('row', { name: `${earlierLabel} ${t('stats.correct.choose', { n: 3 })}` })).toBeInTheDocument();
    const todayLabel = shortDate(TEST_NOW);
    expect(table.getByRole('row', { name: `${todayLabel} ${t('stats.correct.choose', { n: 4 })}` })).toBeInTheDocument();
    unmount();

    seedStats([onEarlier(true), onEarlier(true), onEarlier(true), ...[1, 2, 3, 4].map(() => choose('P5', true))]);
    const again = await openStats();
    const tile = again.sheet.getByText(en['stats.bestDay']).parentElement as HTMLElement;
    expect(within(tile).getByLabelText(t('stats.correct.choose', { n: 4 }))).toBeInTheDocument();
    expect(within(tile).getByText(en['stats.today'])).toBeInTheDocument();
  });
});
