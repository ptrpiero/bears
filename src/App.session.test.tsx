import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Attempt } from './logic/stats';
import { dialog, headerButton, renderApp } from './test/app';
import { en, t } from './test/i18n';
import { FUNCTIONAL_KEY } from './test/functional';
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

const flame = (n: number) => screen.queryByRole('img', { name: t.plural('app.dayStreak', n) });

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

describe('save failures', () => {
  /** Every later write to localStorage fails, like a full storage; reads still work. */
  function breakStorage() {
    const real = window.localStorage;
    const setItem = vi.fn(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    const full = { getItem: (key: string) => real.getItem(key), setItem } as unknown as Storage;
    vi.spyOn(window, 'localStorage', 'get').mockReturnValue(full);
    return setItem;
  }

  const notice = () => screen.queryByRole('status');

  it('shows a discreet notice once per session', async () => {
    seedSettings();
    const setItem = breakStorage();
    const { user } = renderApp();
    expect(setItem).toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveTextContent(en['app.saveFailed']);

    await user.click(within(notice() as HTMLElement).getByRole('button', { name: en['common.close'] }));
    expect(notice()).not.toBeInTheDocument();

    // A later failed save does not bring it back.
    const calls = setItem.mock.calls.length;
    await user.click(headerButton(en['themes.open']));
    await user.click(within(dialog(en['themes.title'])).getByRole('radio', { name: en['palette.lime'] }));
    expect(setItem.mock.calls.length).toBeGreaterThan(calls);
    await act(async () => {});
    expect(notice()).not.toBeInTheDocument();
  });

  it('stays hidden while saving works', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['themes.open']));
    await user.click(within(dialog(en['themes.title'])).getByRole('radio', { name: en['palette.lime'] }));
    await act(async () => {});
    expect(notice()).not.toBeInTheDocument();
  });

  it('shows the notice when only the functional data cannot be saved', async () => {
    seedSettings();
    const real = window.localStorage;
    const setItem = vi.fn((key: string, value: string) => {
      if (key === FUNCTIONAL_KEY) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      real.setItem(key, value);
    });
    const partlyFull = { getItem: (key: string) => real.getItem(key), setItem } as unknown as Storage;
    vi.spyOn(window, 'localStorage', 'get').mockReturnValue(partlyFull);

    renderApp();
    expect(setItem).toHaveBeenCalledWith(FUNCTIONAL_KEY, expect.any(String));
    expect(await screen.findByRole('status')).toHaveTextContent(en['app.saveFailed']);
  });
});
