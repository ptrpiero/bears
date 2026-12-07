import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Attempt } from './logic/stats';
import { renderApp } from './test/app';
import { t } from './test/i18n';
import { seedSettings, seedStats, TEST_NOW } from './test/seed';

/** A right listening answer `days` days from TEST_NOW (negative: in the past). */
function answerOn(days: number): Attempt {
  const date = new Date(TEST_NOW);
  date.setDate(date.getDate() + days);
  return { practice: 'choose', intervalId: 'M3', correct: true, date };
}

/** TEST_NOW moved `days` days ahead, at `hours`:`minutes` local time. */
function later(days: number, hours: number, minutes = 0): Date {
  const date = new Date(TEST_NOW);
  date.setDate(date.getDate() + days);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

const flame = (n: number) => screen.queryByRole('img', { name: t(n === 1 ? 'app.dayStreak.one' : 'app.dayStreak', { n }) });

describe('day streak in a long session', () => {
  // Regression (#62): the streak was computed only when the history changed.
  it('is recomputed when the app comes back to the foreground after midnight', () => {
    seedSettings();
    seedStats([answerOn(-1)]);
    renderApp();
    expect(flame(1)).toBeInTheDocument();

    vi.setSystemTime(later(1, 0, 1));
    act(() => {
      fireEvent(document, new Event('visibilitychange'));
    });
    expect(flame(1)).not.toBeInTheDocument();
  });

  it('is recomputed when the window gets the focus', () => {
    seedSettings();
    seedStats([answerOn(-1), answerOn(0)]);
    renderApp();
    expect(flame(2)).toBeInTheDocument();

    // Practised today: the streak still holds tomorrow, and is lost the day after.
    vi.setSystemTime(later(1, 9));
    act(() => {
      fireEvent.focus(window);
    });
    expect(flame(2)).toBeInTheDocument();
    vi.setSystemTime(later(2, 9));
    act(() => {
      fireEvent.focus(window);
    });
    expect(flame(2)).not.toBeInTheDocument();
  });
});
