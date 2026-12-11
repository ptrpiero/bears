import { describe, expect, it } from 'vitest';
import { CHART_DAYS, cumulativePoints, streakFromDays } from './days';
import {
  addDays,
  bestDay,
  dayPoints,
  practiceDays,
  msUntilNextDay,
  dailySeries,
  dayKey,
  dayTotals,
  emptyHistory,
  intervalTotals,
  isEmptyHistory,
  practiceTotals,
  recordAttempt,
  sanitizeHistory,
  scorePercent,
  UNKNOWN_DIRECTION,
  type StatsHistory,
} from './stats';

const at = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 15);
};

function withDays(keys: string[]): StatsHistory {
  return keys.reduce(
    (h, key) => recordAttempt(h, { practice: 'choose', intervalId: 'P5', correct: true, date: at(key) }),
    emptyHistory(),
  );
}

const streak = (history: StatsHistory, today: Date) => streakFromDays(new Set(practiceDays(history)), today);

describe('stats', () => {
  it('computes local date keys and adds days', () => {
    expect(dayKey(at('2026-03-09'))).toBe('2026-03-09');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30'); // DST change in Europe
  });

  it('records attempts per day, practice, interval and direction', () => {
    let h = emptyHistory();
    const date = at('2026-12-01');
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', direction: 'ascending', correct: true, date });
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', direction: 'ascending', correct: false, date });
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', direction: 'harmonic', correct: true, date });
    h = recordAttempt(h, { practice: 'sing', intervalId: 'P5', direction: 'descending', points: 3, date });
    // Without a direction (old callers, seeded data) the attempt goes under UNKNOWN_DIRECTION.
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct: false, date });
    expect(h.days['2026-12-01']).toEqual({
      choose: { M3: { ascending: [2, 1], harmonic: [1, 1], [UNKNOWN_DIRECTION]: [1, 0] } },
      sing: { P5: { descending: [1, 1, 0, 0] } },
    });
    expect(practiceTotals(h, 'choose')).toEqual({ attempts: 4, correct: 2, points: 2, maxPoints: 4 });
    expect(practiceTotals(h, 'sing')).toEqual({ attempts: 1, correct: 1, points: 3, maxPoints: 3 });
    const day = h.days['2026-12-01'];
    expect(dayTotals(day, 'choose', 'M3')).toEqual({ attempts: 4, correct: 2, points: 2, maxPoints: 4 });
    expect(dayTotals(day, 'choose', 'M3', ['ascending'])).toEqual({ attempts: 2, correct: 1, points: 1, maxPoints: 2 });
    expect(dayTotals(day, 'choose', 'M3', ['descending']).attempts).toBe(0);
    expect(dayTotals(day, 'sing', 'P5', ['descending']).points).toBe(3);
  });

  it('does not modify the initial history', () => {
    const h = emptyHistory();
    recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct: true, date: at('2026-12-01') });
    expect(h).toEqual(emptyHistory());
    expect(isEmptyHistory(h)).toBe(true);
  });

  it('current streak: includes today, or still holds up to yesterday', () => {
    const h = withDays(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(streak(h, at('2026-12-03'))).toBe(3);
    expect(streak(h, at('2026-12-04'))).toBe(3);
    expect(streak(h, at('2026-12-05'))).toBe(0);
    expect(streak(emptyHistory(), at('2026-12-05'))).toBe(0);
  });

  it('best day per practice: most points, the earliest day wins a tie', () => {
    let h = withDays(['2026-11-01', '2026-11-02', '2026-11-02', '2026-11-05', '2026-11-05']);
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct: false, date: at('2026-11-06') });
    h = recordAttempt(h, { practice: 'sing', intervalId: 'M3', points: 3, date: at('2026-11-01') });
    h = recordAttempt(h, { practice: 'sing', intervalId: 'M3', points: 1, date: at('2026-11-07') });
    expect(bestDay(h, 'choose')).toEqual({ key: '2026-11-02', points: 2 });
    expect(bestDay(h, 'sing')).toEqual({ key: '2026-11-01', points: 3 });
    expect(bestDay(emptyHistory(), 'choose')).toBeNull();
    expect(dayPoints(h, 'choose', at('2026-11-05'))).toBe(2);
    expect(dayPoints(h, 'sing', at('2026-11-05'))).toBe(0);
  });

  it('a day with only wrong answers is not a record', () => {
    const h = recordAttempt(emptyHistory(), { practice: 'choose', intervalId: 'M3', correct: false, date: at('2026-11-06') });
    expect(bestDay(h, 'choose')).toBeNull();
  });

  it('daily series of the last 30 days and cumulative', () => {
    const h = withDays(['2026-11-01', '2026-12-04', '2026-12-04', '2026-12-05']);
    const series = dailySeries(h, 'choose', at('2026-12-05'));
    expect(series).toHaveLength(CHART_DAYS);
    expect(series[0]!.key).toBe('2026-11-06');
    expect(series.at(-1)).toEqual({ key: '2026-12-05', attempts: 1, correct: 1, points: 1, maxPoints: 1 });
    expect(cumulativePoints(series).at(-1)).toBe(3);
    expect(dailySeries(h, 'sing', at('2026-12-05')).every((p) => p.attempts === 0)).toBe(true);
  });

  it('totals per interval in order of size', () => {
    let h = emptyHistory();
    for (const [id, correct] of [['P8', true], ['m3', false], ['m3', true]] as const) {
      h = recordAttempt(h, { practice: 'choose', intervalId: id, correct, date: at('2026-12-01') });
    }
    h = recordAttempt(h, { practice: 'choose', intervalId: 'm3', correct: true, date: at('2026-12-02') });
    expect(intervalTotals(h, 'choose')).toEqual([
      { id: 'm3', attempts: 3, correct: 2, points: 2, maxPoints: 3 },
      { id: 'P8', attempts: 1, correct: 1, points: 1, maxPoints: 1 },
    ]);
  });

  it('singing: rounds per outcome and graded score', () => {
    let h = emptyHistory();
    for (const [id, points] of [['P1', 3], ['P1', 2], ['P1', 1], ['P1', 0], ['M2', 2]] as const) {
      h = recordAttempt(h, { practice: 'sing', intervalId: id, points, date: at('2026-12-01') });
    }
    expect(h.days['2026-12-01']?.sing).toEqual({ P1: { [UNKNOWN_DIRECTION]: [4, 1, 1, 1] }, M2: { [UNKNOWN_DIRECTION]: [1, 0, 1, 0] } });
    const totals = practiceTotals(h, 'sing');
    expect(totals).toEqual({ attempts: 5, correct: 4, points: 8, maxPoints: 15 });
    expect(scorePercent(totals)).toBe(53);
    expect(scorePercent({ points: 0, maxPoints: 0 })).toBeNull();
    expect(intervalTotals(h, 'sing').map((r) => r.id)).toEqual(['P1', 'M2']);
    expect(cumulativePoints(dailySeries(h, 'sing', at('2026-12-02'))).at(-1)).toBe(8);
    // a singing round with 0 points still counts as a practice day
    const zero = recordAttempt(emptyHistory(), { practice: 'sing', intervalId: 'P1', points: 0, date: at('2026-12-01') });
    expect(streak(zero, at('2026-12-01'))).toBe(1);
  });

  it('drops invalid data', () => {
    expect(sanitizeHistory(null)).toEqual(emptyHistory());
    expect(sanitizeHistory({ days: 'x' })).toEqual(emptyHistory());
    const up = (tally: number[]) => ({ ascending: tally });
    expect(
      sanitizeHistory({
        days: {
          '2026-12-01': {
            choose: { M3: { ...up([3, 2]), sideways: [1, 1], harmonic: [1, 2] }, XX: up([1, 1]), P5: up([1, 2]), P4: up([-1, 0]) },
            foo: { M3: up([1, 1]) },
          },
          'ieri': { choose: { M3: up([1, 1]) } },
          '2026-12-02': { sing: { P8: up([0, 0, 0, 0]) } },
          '2026-12-03': { sing: { P8: up([1, 1]) }, choose: { P1: up([1, 1]), M2: [1, 1], m3: {} } },
          '2026-12-04': { sing: { P1: { [UNKNOWN_DIRECTION]: [3, 1, 1, 1] }, M2: up([2, 1, 1, 1]), P5: up([2, 0, -1, 0]) } },
        },
      }),
    ).toEqual({
      days: { '2026-12-01': { choose: { M3: up([3, 2]) } }, '2026-12-04': { sing: { P1: { [UNKNOWN_DIRECTION]: [3, 1, 1, 1] } } } },
    });
  });

  it('drops non-existent dates and unsafe counts', () => {
    expect(
      sanitizeHistory({
        days: {
          '2026-13-01': { choose: { M3: { ascending: [1, 1] } } },
          '2026-02-30': { choose: { M3: { ascending: [1, 1] } } },
          '0000-01-01': { choose: { M3: { ascending: [1, 1] } } },
          '2024-02-29': { choose: { M3: { ascending: [1, 1] }, P5: { ascending: [1e300, 0] }, P4: { ascending: [2 ** 53, 1] } } },
        },
      }),
    ).toEqual({ days: { '2024-02-29': { choose: { M3: { ascending: [1, 1] } } } } });
  });
});

describe('msUntilNextDay', () => {
  it('counts the time left to the next local midnight', () => {
    expect(msUntilNextDay(new Date(2026, 11, 7, 12))).toBe(12 * 3_600_000);
    expect(msUntilNextDay(new Date(2026, 11, 7, 23, 59, 59, 500))).toBe(500);
    expect(msUntilNextDay(new Date(2026, 11, 31, 23))).toBe(3_600_000);
    expect(msUntilNextDay(new Date(2026, 11, 7))).toBe(new Date(2026, 11, 8).getTime() - new Date(2026, 11, 7).getTime());
  });
});
