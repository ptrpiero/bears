import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/intervals/logic/stats';
import { loadAdaptive, loadSettings, loadStats } from '../../core/storage/storage';
import { degreeKey, degreesStart, dialog, headerButton, renderApp, trainingStart } from '../../test/app';
import { FUNCTIONAL_KEY, loadFunctional, rightAnswer } from '../../test/functional';
import { fq, functionalQuestions } from '../../test/functionalQuestions';
import { en, t } from '../../test/i18n';
import { seedAdaptive, seedFunctional, seedSettings, seedStats, TEST_NOW } from '../../test/seed';

/** TEST_NOW `days` days ahead (negative: in the past). */
function onDay(days: number): Date {
  const date = new Date(TEST_NOW);
  date.setDate(date.getDate() + days);
  return date;
}

const interval = (days: number): Attempt => ({ practice: 'choose', intervalId: 'M3', correct: true, date: onDay(days) });
const flame = (n: number) => screen.queryByRole('img', { name: t.plural('app.dayStreak', n) });

it.each(['pager.degrees', 'pager.intervals'] as const)('an exercise (%s) shows only the way home, the score and Skip in its top row', async (domain) => {
  seedSettings();
  const { user } = renderApp();
  await user.click(screen.getByRole('radio', { name: en[domain] }));
  await user.click(domain === 'pager.degrees' ? degreesStart() : trainingStart());
  const banner = within(screen.getByRole('banner'));
  expect(banner.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([en['app.homeLabel'], en['exercise.skip']]);
  await user.click(banner.getByRole('button', { name: en['app.homeLabel'] }));
  expect(headerButton(en['stats.open'])).toBeInTheDocument();
  expect(headerButton(en['app.settings'])).toBeInTheDocument();
});

describe('one day streak for both domains', () => {
  beforeEach(() => {
    seedSettings();
  });

  it('a functional result alone today gives a streak of 1', () => {
    seedFunctional({ answers: [rightAnswer('3')] });
    renderApp();
    expect(flame(1)).toBeInTheDocument();
  });

  it('an interval result yesterday plus a functional one today gives 2', () => {
    seedStats([interval(-1)]);
    seedFunctional({ answers: [rightAnswer('3')] });
    renderApp();
    expect(flame(2)).toBeInTheDocument();
  });

  it('a functional day alone does not bridge a gap in the intervals', () => {
    seedStats([interval(-2)]);
    seedFunctional({ answers: [rightAnswer('3')] });
    renderApp();
    expect(flame(1)).toBeInTheDocument();
  });

  it('answering a functional question during use extends the streak and the flame pops', async () => {
    seedStats([interval(-1)]);
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    expect(flame(1)).toBeInTheDocument();
    expect(flame(1)?.querySelector('svg')).not.toHaveClass('motion-safe:animate-flame');

    await user.click(screen.getByRole('radio', { name: en['pager.degrees'] }));
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));

    expect(flame(2)).toBeInTheDocument();
    const icon = flame(2)?.querySelector('svg') as SVGElement;
    expect(icon).toHaveClass('motion-safe:animate-flame');

    // Once: not again on every way back from an exercise.
    fireEvent.animationEnd(icon);
    await user.click(degreesStart());
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    expect(flame(2)?.querySelector('svg')).not.toHaveClass('motion-safe:animate-flame');
  });
});

describe('statistics reset of both domains', () => {
  const resetButton = () => screen.getByRole('button', { name: en['stats.reset'] });

  async function openStats() {
    const view = renderApp();
    await view.user.click(headerButton(en['stats.open']));
    return view;
  }

  function seedBoth() {
    const settings = seedSettings({ practice: 'choose' });
    seedStats([interval(0)]);
    seedAdaptive('choose', [{ intervalId: 'M3', direction: 'ascending' }]);
    seedFunctional({ level: 2, answers: [rightAnswer('3')] });
    return settings;
  }

  it('clears intervals, adaptive scores and the functional history and log; keeps settings and level', async () => {
    const settings = seedBoth();
    const { user } = await openStats();
    await user.click(resetButton());
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));

    expect(loadStats().days).toEqual({});
    expect(loadAdaptive().items).toEqual({});
    const functional = loadFunctional();
    expect(functional.history).toEqual({});
    expect(functional.recent).toEqual([]);
    expect(functional.adaptive).toBeUndefined();
    expect(functional.level).toBe(2);
    expect(loadSettings()).toEqual(settings);
    expect(flame(1)).not.toBeInTheDocument();
  });

  it('cancelling changes nothing in either domain', async () => {
    seedBoth();
    const before = window.localStorage.getItem(FUNCTIONAL_KEY);
    const { user } = await openStats();
    await user.click(resetButton());
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetCancel'] }));

    expect(Object.keys(loadStats().days)).toHaveLength(1);
    expect(Object.keys(loadAdaptive().items)).toHaveLength(1);
    expect(window.localStorage.getItem(FUNCTIONAL_KEY)).toBe(before);
    expect(flame(1)).toBeInTheDocument();
  });
});
