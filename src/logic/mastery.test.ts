import { describe, expect, it } from 'vitest';
import { intervalsForLevel, intervalsForSingLevel } from './levels';
import { isMastered, levelUpFor, MASTERY_RULES, minPerDirection, recentResults } from './mastery';
import { DIRECTIONS, SING_DIRECTIONS, type Direction } from './modes';
import { emptyHistory, recordAttempt, UNKNOWN_DIRECTION, type StatsHistory } from './stats';
import type { IntervalId } from './intervals';
import type { Points } from './score';

/** The pool of most tests: a single, fixed direction. */
const UP: readonly Direction[] = ['ascending'];

function day(d: number): Date {
  return new Date(2026, 11, d, 12);
}

/** `times` listening answers; `direction: null` records them without a direction (statistics v2). */
function answer(
  h: StatsHistory,
  intervalId: IntervalId,
  correct: boolean,
  date: Date,
  times = 1,
  direction: Direction | null = 'ascending',
): StatsHistory {
  for (let i = 0; i < times; i++) {
    h = recordAttempt(h, { practice: 'choose', intervalId, correct, date, ...(direction && { direction }) });
  }
  return h;
}

function sing(h: StatsHistory, intervalId: IntervalId, points: Points, date: Date, times = 1, direction: Direction = 'ascending'): StatsHistory {
  for (let i = 0; i < times; i++) h = recordAttempt(h, { practice: 'sing', intervalId, direction, points, date });
  return h;
}

/**
 * Every interval of listening level `level` answered `right`/`wrong` times in each of `directions`
 * on each of `days`.
 */
function practiceLevel(
  level: 1 | 2 | 3,
  days: number[],
  right: number,
  wrong: number,
  directions: readonly (Direction | null)[] = UP,
): StatsHistory {
  let h = emptyHistory();
  for (const d of days) {
    for (const id of intervalsForLevel(level)) {
      for (const direction of directions) {
        h = answer(h, id, true, day(d), right, direction);
        h = answer(h, id, false, day(d), wrong, direction);
      }
    }
  }
  return h;
}

describe('recentResults', () => {
  it('goes back day by day until enough results are collected', () => {
    let h = emptyHistory();
    h = answer(h, 'M3', false, day(1), 10);
    h = answer(h, 'M3', true, day(2), 6);
    h = answer(h, 'M3', true, day(3), 6);
    const r = recentResults(h, 'choose', 'M3', 10);
    expect(r.attempts).toBe(12);
    expect(r.correct).toBe(12);
    expect(r.days).toEqual(['2026-12-03', '2026-12-02']);
  });

  it('keeps going back until the minimum number of days is covered too', () => {
    let h = answer(emptyHistory(), 'M3', false, day(1), 3);
    h = answer(h, 'M3', true, day(2), 12);
    const r = recentResults(h, 'choose', 'M3', 10, { minDays: 2 });
    expect(r.attempts).toBe(15);
    expect(r.days).toEqual(['2026-12-02', '2026-12-01']);
  });

  it('only counts the given practice and interval', () => {
    let h = answer(emptyHistory(), 'M3', true, day(1), 5);
    h = sing(h, 'M3', 3, day(1), 5);
    h = answer(h, 'P5', true, day(1), 5);
    expect(recentResults(h, 'choose', 'M3', 100).attempts).toBe(5);
    expect(recentResults(h, 'sing', 'M3', 100).points).toBe(15);
  });

  it('counts every direction by default, or only the given ones', () => {
    let h = answer(emptyHistory(), 'M3', true, day(1), 2, 'ascending');
    h = answer(h, 'M3', false, day(1), 3, 'descending');
    h = answer(h, 'M3', true, day(1), 4, null);
    expect(recentResults(h, 'choose', 'M3', 100).attempts).toBe(9);
    expect(recentResults(h, 'choose', 'M3', 100, { directions: ['descending'] }).attempts).toBe(3);
    expect(recentResults(h, 'choose', 'M3', 100, { directions: ['ascending', UNKNOWN_DIRECTION] }).correct).toBe(6);
  });
});

describe('isMastered (listening)', () => {
  const intervals = intervalsForLevel(1);

  it('needs every interval at the threshold over at least two days', () => {
    expect(isMastered(practiceLevel(1, [1, 2], 5, 1), 'choose', intervals, UP)).toBe(true);
  });

  it('one long session on a single day is not enough', () => {
    expect(isMastered(practiceLevel(1, [1], 20, 0), 'choose', intervals, UP)).toBe(false);
  });

  // Regression (#50): with enough results every day, only the latest day used to be counted.
  it('several intensive days are enough', () => {
    expect(isMastered(practiceLevel(1, [1, 2], 12, 0), 'choose', intervals, UP)).toBe(true);
    const month = Array.from({ length: 30 }, (_, i) => i + 1);
    expect(isMastered(practiceLevel(1, month, 10, 0), 'choose', intervals, UP)).toBe(true);
  });

  it('the days are counted per interval, not across intervals', () => {
    let h = emptyHistory();
    intervals.forEach((id, i) => {
      h = answer(h, id, true, day(i + 1), 20);
    });
    expect(isMastered(h, 'choose', intervals, UP)).toBe(false);
  });

  it('too few results are not enough', () => {
    expect(isMastered(practiceLevel(1, [1, 2], 3, 0), 'choose', intervals, UP)).toBe(false);
  });

  it('one weak interval blocks mastery', () => {
    const h = answer(practiceLevel(1, [1, 2], 5, 0), 'P8', false, day(3), 5);
    expect(isMastered(h, 'choose', intervals, UP)).toBe(false);
  });

  it('old mistakes do not count once recent results are good', () => {
    const old = practiceLevel(1, [1], 0, 12);
    const recent = practiceLevel(1, [5, 6], 6, 0);
    const h = { days: { ...old.days, ...recent.days } };
    expect(isMastered(h, 'choose', intervals, UP)).toBe(true);
  });
});

describe('isMastered per direction (#64)', () => {
  const intervals = intervalsForLevel(1);
  const rule = MASTERY_RULES.choose;
  const each = minPerDirection(rule, DIRECTIONS.length);

  it('splits the minimum among the directions of the pool', () => {
    expect(minPerDirection(rule, 1)).toBe(rule.minAttempts);
    expect(each).toBe(Math.ceil(rule.minAttempts / 3));
    expect(minPerDirection(MASTERY_RULES.sing, SING_DIRECTIONS.length)).toBe(Math.ceil(MASTERY_RULES.sing.minAttempts / 2));
  });

  it('in mixed mode every direction must be solid', () => {
    const half = Math.ceil(each / 2);
    expect(isMastered(practiceLevel(1, [1, 2], half, 0, DIRECTIONS), 'choose', intervals, DIRECTIONS)).toBe(true);
    // Great ascending and harmonic answers do not hide weak descending ones.
    let h = practiceLevel(1, [1, 2], 10, 0, ['ascending', 'harmonic']);
    h = answer(h, 'M3', true, day(2), each, 'descending');
    for (const id of intervals.filter((id) => id !== 'M3')) h = answer(h, id, false, day(2), each, 'descending');
    expect(isMastered(h, 'choose', intervals, DIRECTIONS)).toBe(false);
    expect(isMastered(h, 'choose', intervals, ['ascending', 'harmonic'])).toBe(true);
  });

  it('a direction never practised blocks mastery', () => {
    const h = practiceLevel(1, [1, 2], 10, 0, ['ascending', 'harmonic']);
    expect(isMastered(h, 'choose', intervals, DIRECTIONS)).toBe(false);
  });

  it('results without a direction count for the interval but prove no direction', () => {
    const old = practiceLevel(1, [1, 2], 10, 0, [null]);
    expect(isMastered(old, 'choose', intervals, UP)).toBe(false);
    // A few new answers per direction are enough: the old ones cover the minimum and the days.
    let h = old;
    for (const id of intervals) for (const direction of DIRECTIONS) h = answer(h, id, true, day(3), each, direction);
    expect(isMastered(h, 'choose', intervals, DIRECTIONS)).toBe(true);
  });

  it('results in directions outside the pool are ignored', () => {
    const bad = practiceLevel(1, [3], 0, 10, ['harmonic']);
    const good = practiceLevel(1, [1, 2], 5, 0, UP);
    const h = { days: { ...good.days, ...bad.days } };
    expect(isMastered(h, 'choose', intervals, UP)).toBe(true);
    expect(isMastered(h, 'choose', intervals, ['ascending', 'harmonic'])).toBe(false);
  });
});

describe('isMastered (singing)', () => {
  const intervals = intervalsForSingLevel(1);
  const rule = MASTERY_RULES.sing;

  it('two stars on average is enough, with hints all the time it is not', () => {
    let good = emptyHistory();
    let helped = emptyHistory();
    for (const id of intervals) {
      good = sing(good, id, 2, day(1), rule.minAttempts / 2);
      good = sing(good, id, 2, day(2), rule.minAttempts / 2);
      helped = sing(helped, id, 1, day(1), rule.minAttempts / 2);
      helped = sing(helped, id, 1, day(2), rule.minAttempts / 2);
    }
    expect(isMastered(good, 'sing', intervals, UP)).toBe(true);
    expect(isMastered(helped, 'sing', intervals, UP)).toBe(false);
  });

  it('once descending is in the pool, it needs its own rounds', () => {
    let h = emptyHistory();
    for (const id of intervals) {
      h = sing(h, id, 3, day(1), rule.minAttempts / 2);
      h = sing(h, id, 3, day(2), rule.minAttempts / 2);
    }
    expect(isMastered(h, 'sing', intervals, SING_DIRECTIONS)).toBe(false);
    const each = minPerDirection(rule, SING_DIRECTIONS.length);
    for (const id of intervals) h = sing(h, id, 2, day(2), each, 'descending');
    expect(isMastered(h, 'sing', intervals, SING_DIRECTIONS)).toBe(true);
  });
});

describe('levelUpFor', () => {
  it('offers the next level once the current one is mastered', () => {
    const h = practiceLevel(1, [1, 2], 5, 0);
    expect(levelUpFor(h, 'choose', 1, UP)).toBe(2);
    expect(levelUpFor(h, 'choose', 2, UP)).toBeNull();
    expect(levelUpFor(h, 'sing', 1, UP)).toBeNull();
    expect(levelUpFor(h, 'choose', 1, DIRECTIONS)).toBeNull();
  });

  it('never offers anything from the custom or the last level', () => {
    const h = practiceLevel(3, [1, 2], 10, 0);
    expect(levelUpFor(h, 'choose', 'custom', UP)).toBeNull();
    expect(levelUpFor(h, 'choose', 4, UP)).toBeNull();
  });
});
