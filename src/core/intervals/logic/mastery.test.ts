import { DEFAULT_SETTINGS } from '../../settings/logic/settings';
import { singingQuestionPool } from './pool';
import { describe, expect, it } from 'vitest';
import { intervalsForLevel, intervalsForSingLevel, LEVEL_NUMBERS, MAX_LEVEL } from './levels';
import { isMastered, levelDownFor, levelDownWindow, levelUpFor, masteryWindow, nextLevelGap, nextLevelProgress } from './mastery';
import type { RecentResult } from './stats';

const up = ['ascending'] as const;
const both = ['ascending', 'descending'] as const;
const right: RecentResult = { practice: 'choose', level: 1, id: 'M3', direction: 'ascending', day: '2026-01-01', score: 1 };
const listening = Array.from({ length: masteryWindow('choose', 3) }, (_, i) => ({
  ...right, id: intervalsForLevel(1)[i % 3]!,
}));

describe('mastery within the current stint', () => {
  it('scales with pool size and caps both windows', () => {
    expect([3, 8, 12, 16].map(n => masteryWindow('choose', n))).toEqual([30, 32, 48, 48]);
    expect([2, 6, 9, 16].map(n => masteryWindow('sing', n))).toEqual([18, 18, 27, 36]);
  });

  it('needs a full window even with perfect accuracy, with no day minimum', () => {
    expect(levelUpFor(listening.slice(1), 'choose', 1, up)).toBeNull();
    expect(levelUpFor(listening, 'choose', 1, up)).toBe(2);
    expect(levelUpFor([...listening, { ...right, day: '2026-02-01' }], 'choose', 1, up)).toBe(2);
    expect(levelUpFor(listening, 'choose', 'custom', up)).toBeNull();
    expect(levelUpFor(listening, 'choose', LEVEL_NUMBERS.at(-1)!, up)).toBeNull();
  });

  it('caps singing offers at the last playable level and listening at 8', () => {
    const level = MAX_LEVEL;
    const ids = intervalsForSingLevel(level);
    const results = ids.flatMap(id => Array<RecentResult>(4).fill({ ...right, practice: 'sing', id, level, score: 3 }));
    expect(isMastered(results, 'sing', ids, up)).toBe(true);
    expect(levelUpFor(results, 'sing', level, up)).toBeNull();
    expect(levelUpFor(listening, 'choose', MAX_LEVEL, up)).toBeNull();
  });

  it('another numbered level interrupts a stint, custom and singing do not', () => {
    expect(levelUpFor([...listening, { ...right, level: 2 }, right], 'choose', 1, up)).toBeNull();
    const custom: RecentResult = { ...right, level: undefined, score: 0 };
    expect(levelUpFor([...listening.slice(1), custom, custom], 'choose', 1, up)).toBeNull();
    expect(levelUpFor([...listening.slice(1), custom, custom, right], 'choose', 1, up)).toBe(2);
    expect(levelUpFor([...listening, { ...right, practice: 'sing' }], 'choose', 1, up)).toBe(2);
  });

  it('says what the next level still needs: rounds, then the weakest interval, a direction, the overall accuracy', () => {
    const ids = intervalsForLevel(1);
    const gap = (recent: readonly RecentResult[], directions: readonly ('ascending' | 'descending')[] = up) => nextLevelGap(recent, 'choose', 1, directions, ids);
    expect(gap([])).toBeNull();
    expect(gap(listening.slice(4))).toEqual({ kind: 'rounds', left: 4 });
    const weak = listening.map((r): RecentResult => ({ ...r, score: r.id === 'P5' ? 0 : 1 }));
    expect(gap(weak)).toEqual({ kind: 'interval', id: 'P5' });
    expect(gap(listening, both)).toEqual({ kind: 'direction', direction: 'descending' });
    const early = listening.map((r, i): RecentResult => ({ ...r, score: i < 12 ? 0 : 1 }));
    expect(gap(early)).toEqual({ kind: 'accuracy' });
    expect(gap(listening)).toBeNull();
    expect(nextLevelGap(weak, 'choose', 'custom', up, ids)).toBeNull();
    expect(nextLevelGap(weak.map((r) => ({ ...r, level: MAX_LEVEL })), 'choose', MAX_LEVEL, up, ids)).toBeNull();
  });

  it('requires 80% overall and four correct in each last six', () => {
    const results = listening.map(r => ({ ...r }));
    for (const row of results.slice(0, 6)) row.score = 0;
    expect(levelUpFor(results, 'choose', 1, up)).toBe(2);
    results[6]!.score = 0;
    expect(levelUpFor(results, 'choose', 1, up)).toBeNull();
    const misses: RecentResult[] = Array(3).fill({ ...right, score: 0 });
    expect(levelUpFor([...listening, ...misses], 'choose', 1, up)).toBeNull();
    expect(levelUpFor([...listening, ...misses.slice(1)], 'choose', 1, up)).toBe(2);
  });

  it('checks both coverage and accuracy in each direction inside the aggregate window', () => {
    const mixed = listening.map((r, i): RecentResult => ({ ...r, direction: i < 10 ? 'descending' : 'ascending', score: i < 4 ? 0 : 1 }));
    expect(levelUpFor(mixed, 'choose', 1, both)).toBeNull();
    mixed[0]!.score = 1;
    expect(levelUpFor(mixed, 'choose', 1, both)).toBe(2);
    expect(levelUpFor([...mixed, ...listening.slice(0, 5)], 'choose', 1, both)).toBeNull();
  });

  it('checks 12 intervals with coverage outside the last 48 answers', () => {
    const ids = intervalsForLevel(4);
    const rows = Array.from({ length: 60 }, (_, i): RecentResult => ({ ...right, id: ids[i % ids.length]!, score: i >= 52 ? 0 : 1 }));
    expect(isMastered(rows, 'choose', ids, up)).toBe(true);
    expect(isMastered(rows.slice(-47), 'choose', ids, up)).toBe(false);
  });

  it('requires two stars overall and 1.5 per interval and direction in singing', () => {
    const level = 6;
    const ids = intervalsForSingLevel(level);
    const rows = Array.from({ length: masteryWindow('sing', ids.length) }, (_, i): RecentResult => ({
      ...right, practice: 'sing', level, id: ids[i % ids.length]!, score: 2, direction: i < 4 ? 'descending' : 'ascending',
    }));
    expect(levelUpFor(rows, 'sing', level, both)).toBe(7);
    rows[0]!.score = 1;
    expect(levelUpFor(rows, 'sing', level, both)).toBeNull();
    for (const r of rows.slice(4)) r.score = 3;
    rows[1]!.score = rows[2]!.score = 1;
    expect(levelUpFor(rows, 'sing', level, both)).toBeNull();
    expect(levelUpFor(rows, 'sing', level, up)).toBeNull();
    for (const r of rows) r.score = r.id === ids[0] ? 1 : 3;
    expect(levelUpFor(rows, 'sing', level, both)).toBeNull();
  });
});

describe('lower level', () => {
  it('skips pre-F6 listening results for intervals or directions outside the current pool', () => {
    const row = { ...right, level: 2, score: 0 } as const;
    const size = levelDownWindow(intervalsForLevel(2).length);
    const old = Array.from({ length: size }, (_, i): RecentResult =>
      i % 2 ? { ...row, direction: 'descending' } : { ...row, id: 'M2' },
    );
    expect(levelDownFor(old, 'choose', 2)).toBeNull();
    expect(levelDownFor([...old, ...Array<RecentResult>(size).fill(row)], 'choose', 2)).toBe(1);
  });

  it.each(['choose', 'sing'] as const)('uses the full %s window and at most 20%% successes', practice => {
    const size = levelDownWindow((practice === 'choose' ? intervalsForLevel : intervalsForSingLevel)(2).length);
    const rows = Array.from({ length: size }, (_, i): RecentResult => ({
      ...right, practice, level: 2,
      score: i < Math.floor(size / 5) ? (practice === 'sing' ? 2 : 1) : (practice === 'sing' ? 1 : 0),
    }));
    expect(levelDownFor(rows, practice, 2)).toBe(1);
    expect(levelDownFor(rows.slice(1), practice, 2)).toBeNull();
    rows[size - 1]!.score = practice === 'sing' ? 2 : 1;
    expect(levelDownFor(rows, practice, 2)).toBeNull();
    expect(levelDownFor(rows, practice, 'custom')).toBeNull();
    expect(levelDownFor(rows, practice, 1)).toBeNull();
  });
});

it('uses only the reachable singing intervals to offer a higher or lower level', () => {
  const level = 4;
  const { intervals } = singingQuestionPool({
    ...DEFAULT_SETTINGS, practice: 'sing', singLevel: level, measuredRange: { low: 60, high: 72 },
  });
  expect(intervals).not.toContain('P8');
  const rows = intervals.flatMap(id => Array<RecentResult>(4).fill({ ...right, practice: 'sing', id, level, score: 3 }));
  expect(levelUpFor(rows, 'sing', level, up, intervals)).toBe(5);
  expect(levelUpFor(rows, 'sing', level, up)).toBeNull();
  const unreachable = Array<RecentResult>(levelDownWindow(intervals.length)).fill({
    ...right, practice: 'sing', id: 'P8', level, score: 0,
  });
  expect(levelDownFor([...rows, ...unreachable], 'sing', level, intervals)).toBeNull();
});

describe('progress to the next level', () => {
  const ids = intervalsForLevel(1);
  const progress = (recent: readonly RecentResult[], directions: readonly ('ascending' | 'descending')[] = up) => nextLevelProgress(recent, 'choose', 1, directions, ids);

  it('fills with the rounds of the current stint and says how many are left', () => {
    expect(progress(listening.slice(0, 15))).toEqual({ value: 0.5, left: 15 });
    expect(progress([...listening, { ...right, level: 2 }, right])).toEqual({ value: 1 / 30, left: 29 });
  });

  it('is not full while an interval, a direction or the accuracy is missing, and full once mastered', () => {
    const weak = listening.map((r): RecentResult => ({ ...r, score: r.id === 'P5' ? 0 : 1 }));
    for (const missing of [progress(weak), progress(listening, both)]) {
      expect(missing?.left).toBeNull();
      expect(missing?.value).toBeGreaterThan(0.9);
      expect(missing?.value).toBeLessThan(1);
    }
    expect(progress(listening)).toEqual({ value: 1, left: null });
  });

  it('is nothing before the first round, on Custom and at the last level', () => {
    expect(progress([])).toBeNull();
    expect(progress([{ ...right, level: 2 }])).toBeNull();
    expect(nextLevelProgress(listening, 'choose', 'custom', up, ids)).toBeNull();
    expect(nextLevelProgress(listening.map((r) => ({ ...r, level: MAX_LEVEL })), 'choose', MAX_LEVEL, up, ids)).toBeNull();
  });
});
