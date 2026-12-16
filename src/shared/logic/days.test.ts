import { describe, expect, it } from 'vitest';
import { addDays, cumulativePoints, dayKey, isValidDayKey, keyToDate, msUntilNextDay, streakFromDays } from './days';

const at = (key: string) => keyToDate(key);

describe('day keys', () => {
  it('formats local dates and parses them back at noon', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(keyToDate('2026-01-05').getHours()).toBe(12);
    expect(dayKey(keyToDate('2026-12-31'))).toBe('2026-12-31');
    expect(() => keyToDate('nope')).toThrow();
  });

  it('validates real dates only', () => {
    expect(isValidDayKey('2026-02-28')).toBe(true);
    expect(isValidDayKey('2024-02-29')).toBe(true);
    expect(isValidDayKey('2026-02-29')).toBe(false);
    expect(isValidDayKey('2026-13-01')).toBe(false);
    expect(isValidDayKey('1969-12-31')).toBe(false);
    expect(isValidDayKey('26-1-1')).toBe(false);
  });

  it('adds days across months, years and a DST change', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('counts the milliseconds to the next local midnight', () => {
    expect(msUntilNextDay(new Date(2026, 11, 7, 12))).toBe(12 * 3_600_000);
    expect(msUntilNextDay(new Date(2026, 11, 7, 23, 59, 59, 500))).toBe(500);
  });
});

describe('streakFromDays', () => {
  it('is 0 without days', () => {
    expect(streakFromDays(new Set(), at('2026-12-05'))).toBe(0);
  });

  it('counts consecutive days ending today', () => {
    const days = new Set(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(streakFromDays(days, at('2026-12-03'))).toBe(3);
  });

  it('holds through yesterday when today has no practice yet', () => {
    const days = new Set(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(streakFromDays(days, at('2026-12-04'))).toBe(3);
    expect(streakFromDays(days, at('2026-12-05'))).toBe(0);
  });

  it('stops at a gap', () => {
    const days = new Set(['2026-12-01', '2026-12-03', '2026-12-04']);
    expect(streakFromDays(days, at('2026-12-04'))).toBe(2);
  });

  it('counts across a DST change and a year boundary', () => {
    expect(streakFromDays(new Set(['2026-03-28', '2026-03-29', '2026-03-30']), at('2026-03-30'))).toBe(3);
    expect(streakFromDays(new Set(['2025-12-31', '2026-01-01']), at('2026-01-01'))).toBe(2);
  });
});

describe('cumulativePoints', () => {
  it('adds the points day by day, oldest first', () => {
    expect(cumulativePoints([{ points: 1 }, { points: 0 }, { points: 3 }])).toEqual([1, 1, 4]);
    expect(cumulativePoints([])).toEqual([]);
  });
});
