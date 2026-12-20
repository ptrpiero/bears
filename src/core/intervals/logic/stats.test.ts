import { describe, expect, it } from 'vitest';
import { MAX_LEVEL } from './levels';
import { CHART_DAYS, cumulativePoints, streakFromDays } from '../../../shared/logic/days';
import {
  addDays,
  confusedWith, driftOf, recordPitch, RECENT_CAP, TREND_MIN, TREND_WINDOW,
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
  levelTrend,
  topConfusion,
  CONFUSED_MIN,
  type RecentResult,
  practiceTotals,
  perDirectionTotals,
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
      recent: [], days: { '2026-12-01': { choose: { M3: up([3, 2]) } }, '2026-12-04': { sing: { P1: { [UNKNOWN_DIRECTION]: [3, 1, 1, 1] } } } },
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
    ).toEqual({ recent: [], days: { '2024-02-29': { choose: { M3: { ascending: [1, 1] } } } } });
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

describe('interval memory', () => {
  const day = '2026-12-01';
  const date = at(day);
  const miss = { practice: 'choose', intervalId: 'M3', direction: 'descending', correct: false, chosen: 'P5', level: 1, date } as const;

  it('caps each practice independently, newest last, on recording and load', () => {
    let h = emptyHistory();
    for (let i = 0; i <= RECENT_CAP; i++) {
      const level = i ? 2 : 1;
      h = recordAttempt(h, { ...miss, level });
      h = recordAttempt(h, { practice: 'sing', intervalId: 'M2', direction: 'ascending', level, points: 2, date });
    }
    expect(h.recent).toHaveLength(2 * RECENT_CAP);
    expect(h.recent.every(r => r.level === 2)).toBe(true);
    expect(sanitizeHistory({ ...h, recent: [...h.recent, ...h.recent] })).toEqual(h);
    expect(sanitizeHistory({ days: h.days }).recent).toEqual([]);
  });

  it('stores the actual choice and sums both directions of a pair only in reports', () => {
    const first = recordAttempt(emptyHistory(), miss);
    const second = recordAttempt(first, { ...miss, intervalId: 'P5', chosen: 'M3', date: at('2026-12-02') });
    const h = recordAttempt(second, { ...miss, chosen: 'P8' });
    expect(h.days[day]?.confused).toEqual({ M3: { P5: 1, P8: 1 } });
    expect(h.recent[0]).toMatchObject({ day, id: 'M3', score: 0, chosen: 'P5', level: 1 });
    expect(confusedWith(h, 'M3')).toEqual([{ id: 'P5', count: 2 }, { id: 'P8', count: 1 }]);
    expect(confusedWith(h, 'P5')).toEqual([{ id: 'M3', count: 2 }]);
  });

  it('preserves the listening score and confusion for compounds at the top level', () => {
    const history = recordAttempt(emptyHistory(), {
      practice: 'choose', intervalId: 'P12', chosen: 'M9', direction: 'harmonic',
      correct: false, level: MAX_LEVEL, date: at(day),
    });
    const loaded = sanitizeHistory(history);
    expect(loaded).toEqual(history);
    expect(intervalTotals(loaded, 'choose')).toMatchObject([{ id: 'P12', attempts: 1, correct: 0 }]);
    expect(confusedWith(loaded, 'M9')).toEqual([{ id: 'P12', count: 1 }]);
  });

  it('repairs malformed entries independently', () => {
    const good = recordAttempt(emptyHistory(), miss).recent[0]!;
    const bad = [{ practice: 'other' }, { score: 3 }, { level: 99 }, { day: 'bad' }, { direction: 'up' }, { chosen: 'P1' }];
    const history = sanitizeHistory({
      recent: [null, good, ...bad.map(b => ({ ...good, ...b }))],
      days: { [day]: { confused: { M3: { P5: 1, P1: 2, M3: 2, M2: -4 }, P1: { P5: 2 } } } },
      drift: { M3: [-100, 100, '2', 150, NaN], X: [0] },
    });
    expect(history.recent).toEqual([good]);
    expect(history.days[day]?.confused).toEqual({ M3: { P5: 1 } });
    expect(history.drift).toEqual({ M3: [-100, 100] });
  });

  it('uses the last eligible signed attempts, independently of round scoring', () => {
    let h = recordPitch(emptyHistory(), 'P5', 100);
    for (let i = 1; i < TREND_MIN - 1; i++) h = recordPitch(h, 'P5', -14);
    expect(driftOf(recordPitch(h, 'P5', 150), 'P5')).toBeNull();
    for (let i = 0; i < TREND_WINDOW; i++) h = recordPitch(h, 'P5', -14);
    expect(driftOf(h, 'P5')).toEqual({ n: TREND_WINDOW, mean: -14, sd: 0 });
    expect(h.recent).toEqual([]);
  });
});

it('counts each direction independently and includes unattributed legacy attempts in All', () => {
  const date = new Date(2026, 5, 20);
  let history = emptyHistory();
  history = recordAttempt(history, { date, practice: 'choose', intervalId: 'M3', direction: 'ascending', correct: true });
  history = recordAttempt(history, { date, practice: 'choose', intervalId: 'M3', direction: 'descending', correct: false });
  history = recordAttempt(history, { date, practice: 'choose', intervalId: 'P5', correct: true });
  expect(perDirectionTotals(history, 'choose')).toMatchObject({
    ascending: { attempts: 1, correct: 1 },
    descending: { attempts: 1, correct: 0 },
    harmonic: { attempts: 0 },
    [UNKNOWN_DIRECTION]: { attempts: 1, correct: 1 },
  });
  expect(intervalTotals(history, 'choose', 'descending')).toMatchObject([{ id: 'M3', attempts: 1, correct: 0 }]);
  expect(practiceTotals(history, 'choose')).toMatchObject({ attempts: 3, correct: 2 });
});

describe('levelTrend', () => {
  const at1: RecentResult = { practice: 'choose', level: 1, id: 'M3', direction: 'ascending', day: '2026-01-01', score: 1 };
  const run = (n: number, patch: Partial<RecentResult> = {}) => Array.from({ length: n }, (): RecentResult => ({ ...at1, ...patch }));

  it('compares the latest answers with as many before them at the same level', () => {
    const recent = [...run(TREND_WINDOW / 2, { score: 0 }), ...run(TREND_WINDOW / 2), ...run(TREND_WINDOW)];
    expect(levelTrend(recent)).toEqual({ level: 1, n: TREND_WINDOW, before: 50, latest: 100 });
  });

  it('never mixes levels or practices, and waits for both groups', () => {
    const full = run(2 * TREND_WINDOW);
    expect(levelTrend([])).toBeNull();
    expect(levelTrend(full.slice(1))).toBeNull();
    expect(levelTrend([...full, ...run(1, { level: 2 })])).toBeNull();
    const others = [...run(30, { practice: 'sing', score: 0 }), ...run(5, { level: undefined, score: 0 })];
    expect(levelTrend([...full, ...others])).toMatchObject({ level: 1, before: 100, latest: 100 });
  });
});

describe('topConfusion', () => {
  const miss = (asked: 'M3' | 'P5', chosen: 'P8' | 'P4', times: number) =>
    Array.from({ length: times }, () => ({ practice: 'choose' as const, intervalId: asked, correct: false, chosen, date: at('2026-01-01') }));

  it('gives the pair mixed up most, once it is more than a slip', () => {
    expect(topConfusion(miss('M3', 'P8', CONFUSED_MIN - 1).reduce(recordAttempt, emptyHistory()))).toBeNull();
    const history = [...miss('M3', 'P8', CONFUSED_MIN), ...miss('P5', 'P4', CONFUSED_MIN + 1)].reduce(recordAttempt, emptyHistory());
    expect([...(topConfusion(history) ?? [])].sort()).toEqual(['P4', 'P5']);
  });
});
