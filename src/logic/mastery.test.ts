import { describe, expect, it } from 'vitest';
import { intervalsForLevel, intervalsForSingLevel } from './levels';
import { isMastered, levelUpFor, MASTERY_RULES, recentResults } from './mastery';
import { emptyHistory, recordAttempt, type StatsHistory } from './stats';
import type { IntervalId } from './intervals';
import type { Points } from './score';

function day(d: number): Date {
  return new Date(2026, 11, d, 12);
}

function answer(h: StatsHistory, intervalId: IntervalId, correct: boolean, date: Date, times = 1): StatsHistory {
  for (let i = 0; i < times; i++) h = recordAttempt(h, { practice: 'choose', intervalId, correct, date });
  return h;
}

function sing(h: StatsHistory, intervalId: IntervalId, points: Points, date: Date, times = 1): StatsHistory {
  for (let i = 0; i < times; i++) h = recordAttempt(h, { practice: 'sing', intervalId, points, date });
  return h;
}

/** Every interval of listening level `level` answered `right`/`wrong` times on each of `days`. */
function practiceLevel(level: 1 | 2 | 3, days: number[], right: number, wrong: number): StatsHistory {
  let h = emptyHistory();
  for (const d of days) {
    for (const id of intervalsForLevel(level)) {
      h = answer(h, id, true, day(d), right);
      h = answer(h, id, false, day(d), wrong);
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
    const r = recentResults(h, 'choose', 'M3', 10, 2);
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
});

describe('isMastered (listening)', () => {
  const intervals = intervalsForLevel(1);

  it('needs every interval at the threshold over at least two days', () => {
    expect(isMastered(practiceLevel(1, [1, 2], 5, 1), 'choose', intervals)).toBe(true);
  });

  it('one long session on a single day is not enough', () => {
    expect(isMastered(practiceLevel(1, [1], 20, 0), 'choose', intervals)).toBe(false);
  });

  // Regression (#50): with enough results every day, only the latest day used to be counted.
  it('several intensive days are enough', () => {
    expect(isMastered(practiceLevel(1, [1, 2], 12, 0), 'choose', intervals)).toBe(true);
    const month = Array.from({ length: 30 }, (_, i) => i + 1);
    expect(isMastered(practiceLevel(1, month, 10, 0), 'choose', intervals)).toBe(true);
  });

  it('the days are counted per interval, not across intervals', () => {
    let h = emptyHistory();
    intervals.forEach((id, i) => {
      h = answer(h, id, true, day(i + 1), 20);
    });
    expect(isMastered(h, 'choose', intervals)).toBe(false);
  });

  it('too few results are not enough', () => {
    expect(isMastered(practiceLevel(1, [1, 2], 3, 0), 'choose', intervals)).toBe(false);
  });

  it('one weak interval blocks mastery', () => {
    const h = answer(practiceLevel(1, [1, 2], 5, 0), 'P8', false, day(3), 5);
    expect(isMastered(h, 'choose', intervals)).toBe(false);
  });

  it('old mistakes do not count once recent results are good', () => {
    const old = practiceLevel(1, [1], 0, 12);
    const recent = practiceLevel(1, [5, 6], 6, 0);
    const h = { days: { ...old.days, ...recent.days } };
    expect(isMastered(h, 'choose', intervals)).toBe(true);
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
    expect(isMastered(good, 'sing', intervals)).toBe(true);
    expect(isMastered(helped, 'sing', intervals)).toBe(false);
  });
});

describe('levelUpFor', () => {
  it('offers the next level once the current one is mastered', () => {
    const h = practiceLevel(1, [1, 2], 5, 0);
    expect(levelUpFor(h, 'choose', 1)).toBe(2);
    expect(levelUpFor(h, 'choose', 2)).toBeNull();
    expect(levelUpFor(h, 'sing', 1)).toBeNull();
  });

  it('never offers anything from the custom or the last level', () => {
    const h = practiceLevel(3, [1, 2], 10, 0);
    expect(levelUpFor(h, 'choose', 'custom')).toBeNull();
    expect(levelUpFor(h, 'choose', 4)).toBeNull();
  });
});
