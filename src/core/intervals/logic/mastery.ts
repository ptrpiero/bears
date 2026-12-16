/** Level offers use recent results from the current numbered stint. The windows scale with the practice and number of intervals. */
import type { IntervalId } from './intervals';
import { LEVEL_NUMBERS, LISTEN_LEVELS, SING_LEVELS, intervalsForLevel, intervalsForSingLevel, type LevelNumber, type LevelSetting } from './levels';
import type { Direction } from './modes';
import type { Practice } from '../../settings/logic/settings';
import type { RecentResult } from './stats';

export interface LevelSuggestion {
  level: LevelNumber;
  kind: 'down' | 'up';
}

/** Each practice has its own progression. A custom answer also ends the numbered stint. */
function currentStint(recent: readonly RecentResult[], practice: Practice, level: LevelNumber) {
  const results = recent.filter(r => r.practice === practice);
  let start = results.length;
  while (start && results[start - 1]?.level === level) start--;
  return results.slice(start);
}

export function masteryWindow(practice: Practice, size: number) {
  return practice === 'choose' ? Math.min(48, Math.max(30, 4 * size)) : Math.min(36, Math.max(18, 3 * size));
}

function mean(results: RecentResult[]) {
  return results.reduce((sum, r) => sum + r.score, 0) / results.length;
}

/** Aggregate accuracy, coverage of each interval across the stint and each direction inside the window. */
export function isMastered(
  stint: RecentResult[],
  practice: Practice,
  intervals: readonly IntervalId[],
  directions: readonly Direction[],
): boolean {
  if (!intervals.length || !directions.length) return false;
  const singing = practice === 'sing';
  const size = masteryWindow(practice, intervals.length);
  const window = stint.slice(-size);
  if (window.length < size || mean(window) < (singing ? 2 : 0.8)) return false;
  if (directions.length > 1 && !directions.every(direction => {
    const group = window.filter(r => r.direction === direction);
    return group.length >= (singing ? 4 : 6) && mean(group) >= (singing ? 1.5 : 0.7);
  })) return false;

  return intervals.every(id => {
    const group = stint.filter(r => r.id === id).slice(singing ? -4 : -6);
    return singing ? group.length >= 3 && mean(group) >= 1.5 : group.filter(r => r.score === 1).length >= 4;
  });
}

function pool(practice: Practice, level: LevelNumber) {
  return practice === 'sing' ? intervalsForSingLevel(level) : intervalsForLevel(level);
}

export function levelUpFor(
  recent: readonly RecentResult[],
  practice: Practice,
  level: LevelSetting,
  directions: readonly Direction[],
  eligibleIntervals?: readonly IntervalId[],
): LevelNumber | null {
  if (level === 'custom') return null;
  const next = LEVEL_NUMBERS.find(n => n > level);
  if (!next) return null;
  const intervals = eligibleIntervals ?? pool(practice, level);
  const stint = currentStint(recent, practice, level).filter(r => intervals.includes(r.id) && directions.includes(r.direction));
  return isMastered(stint, practice, intervals, directions) ? next : null;
}

export function levelDownWindow(size: number) {
  return size <= 5 ? 8 : 10;
}

/** At most 20% successful rounds. A singing round succeeds with at least two stars. */
export function levelDownFor(
  recent: readonly RecentResult[],
  practice: Practice,
  level: LevelSetting,
  eligibleIntervals?: readonly IntervalId[],
): LevelNumber | null {
  if (level === 'custom' || level === 1) return null;
  const intervals = eligibleIntervals ?? pool(practice, level);
  const { directions } = (practice === 'sing' ? SING_LEVELS : LISTEN_LEVELS)[level];
  const eligible = currentStint(recent, practice, level).filter(r =>
    intervals.includes(r.id) && directions.includes(r.direction),
  );
  const size = levelDownWindow(intervals.length);
  const window = eligible.slice(-size);
  const right = window.filter(r => r.score >= (practice === 'sing' ? 2 : 1)).length;
  return window.length === size && right <= Math.floor(size * 0.2) ? (level - 1) as LevelNumber : null;
}
