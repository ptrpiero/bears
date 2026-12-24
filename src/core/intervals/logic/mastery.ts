/** Level offers use recent results from the current numbered stint. The windows scale with the practice and number of intervals. */
import type { IntervalId } from './intervals';
import { LEVEL_NUMBERS, LISTEN_LEVELS, SING_LEVELS, intervalsForLevel, intervalsForSingLevel, type LevelNumber, type LevelSetting } from './levels';
import type { Direction } from './modes';
import type { Practice } from '../../settings/logic/settings';
import type { RecentResult } from './stats';
import { progressToward, type Progress } from '../../../shared/logic/progress';

export interface LevelSuggestion {
  level: LevelNumber;
  kind: 'down' | 'up';
}

/** Each practice has its own progression. Another numbered level ends the stint; custom answers (no level) leave it as it was. */
function currentStint(recent: readonly RecentResult[], practice: Practice, level: LevelNumber) {
  const results = recent.filter(r => r.practice === practice && r.level !== undefined);
  let start = results.length;
  while (start && results[start - 1]?.level === level) start--;
  return results.slice(start);
}

export function masteryWindow(practice: Practice, size: number) {
  return practice === 'choose' ? Math.min(48, Math.max(30, 4 * size)) : Math.min(36, Math.max(18, 3 * size));
}

function mean(results: readonly RecentResult[]) {
  return results.reduce((sum, r) => sum + r.score, 0) / results.length;
}

/** The first thing still missing before the next level is offered. */
export type MasteryGap =
  | { kind: 'rounds'; left: number }
  | { kind: 'interval'; id: IntervalId }
  | { kind: 'direction'; direction: Direction }
  | { kind: 'accuracy' };

/**
 * Aggregate accuracy, coverage of each interval across the stint and each direction inside the window. Null: mastered.
 * With enough rounds the weakest interval comes first: it is what to practise, whatever the average says.
 */
export function masteryGap(
  stint: readonly RecentResult[],
  practice: Practice,
  intervals: readonly IntervalId[],
  directions: readonly Direction[],
): MasteryGap | null {
  const singing = practice === 'sing';
  const size = masteryWindow(practice, intervals.length);
  const window = stint.slice(-size);
  if (window.length < size) return { kind: 'rounds', left: size - window.length };

  const uncovered = intervals.flatMap(id => {
    const group = stint.filter(r => r.id === id).slice(singing ? -4 : -6);
    const covered = singing ? group.length >= 3 && mean(group) >= 1.5 : group.filter(r => r.score === 1).length >= 4;
    return covered ? [] : [{ id, points: group.reduce((sum, r) => sum + r.score, 0) }];
  }).sort((a, b) => a.points - b.points);
  if (uncovered[0]) return { kind: 'interval', id: uncovered[0].id };

  const weak = directions.length > 1 && directions.find(direction => {
    const group = window.filter(r => r.direction === direction);
    return group.length < (singing ? 4 : 6) || mean(group) < (singing ? 1.5 : 0.7);
  });
  if (weak) return { kind: 'direction', direction: weak };
  return mean(window) < (singing ? 2 : 0.8) ? { kind: 'accuracy' } : null;
}

export function isMastered(
  stint: readonly RecentResult[],
  practice: Practice,
  intervals: readonly IntervalId[],
  directions: readonly Direction[],
): boolean {
  return intervals.length > 0 && directions.length > 0 && masteryGap(stint, practice, intervals, directions) === null;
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
  return isMastered(evidence(recent, practice, level, directions, intervals), practice, intervals, directions) ? next : null;
}

function evidence(
  recent: readonly RecentResult[], practice: Practice, level: LevelNumber, directions: readonly Direction[], intervals: readonly IntervalId[],
) {
  return currentStint(recent, practice, level).filter(r => intervals.includes(r.id) && directions.includes(r.direction));
}

/** What the next level still needs, once the stint has started. Null also at the last level, on Custom and when mastered. */
export function nextLevelGap(
  recent: readonly RecentResult[],
  practice: Practice,
  level: LevelSetting,
  directions: readonly Direction[],
  intervals: readonly IntervalId[],
): MasteryGap | null {
  if (level === 'custom' || level === LEVEL_NUMBERS.at(-1)) return null;
  const stint = evidence(recent, practice, level, directions, intervals);
  return stint.length ? masteryGap(stint, practice, intervals, directions) : null;
}

/** How close the next level is: the share of the mastery window filled. Null where `nextLevelGap` has no goal: Custom, the last level, a stint not started. */
export function nextLevelProgress(
  recent: readonly RecentResult[],
  practice: Practice,
  level: LevelSetting,
  directions: readonly Direction[],
  intervals: readonly IntervalId[],
): Progress | null {
  if (level === 'custom' || level === LEVEL_NUMBERS.at(-1)) return null;
  const stint = evidence(recent, practice, level, directions, intervals);
  return progressToward(stint.length, masteryWindow(practice, intervals.length), isMastered(stint, practice, intervals, directions));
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
