import type { IntervalId } from './intervals';
import { intervalsForLevel, intervalsForSingLevel, type LevelNumber, type LevelSetting } from './levels';
import type { Direction } from './modes';
import { dayTotals, UNKNOWN_DIRECTION, type DirectionKey, type StatsHistory, type Totals } from './stats';
import type { Practice } from '../storage';

/**
 * When a level counts as mastered: every interval of the level, over its most recent results (at least
 * `minAttempts` of them, from at least `minDays` different days, so one lucky session is not enough),
 * has a score of at least `minScore` (listening: right answers; singing: stars out of 3). On top of
 * that every direction of the pool must be solid on its own: see `isMastered`.
 */
export interface MasteryRule {
  minAttempts: number;
  minScore: number;
  minDays: number;
}

export const MASTERY_RULES: Readonly<Record<Practice, MasteryRule>> = {
  // Listening: 8 of the last ~10 answers right.
  choose: { minAttempts: 10, minScore: 0.8, minDays: 2 },
  // Singing: rounds are slower, so fewer of them; 2 stars on average (right within three attempts, no hints).
  sing: { minAttempts: 6, minScore: 2 / 3, minDays: 2 },
};

/** Gentle level change offered during an exercise: back one level when struggling, up one when mastered. */
export interface LevelSuggestion {
  level: LevelNumber;
  kind: 'down' | 'up';
}

export interface RecentResult extends Totals {
  /** Days the results come from. */
  days: string[];
}

export interface RecentOptions {
  /** Distinct days to cover as well (default 1). */
  minDays?: number;
  /** Only the results of these directions (default: all, direction-less ones included). */
  directions?: readonly DirectionKey[];
}

/**
 * Most recent results of one interval, going back day by day until at least `minAttempts` results
 * from at least `minDays` different days are collected (stats are aggregated per day, so the last
 * day may add a few more).
 */
export function recentResults(
  history: StatsHistory,
  practice: Practice,
  intervalId: IntervalId,
  minAttempts: number,
  { minDays = 1, directions }: RecentOptions = {},
): RecentResult {
  const out: RecentResult = { attempts: 0, correct: 0, points: 0, maxPoints: 0, days: [] };
  const keys = Object.keys(history.days).sort().reverse();
  for (const key of keys) {
    if (out.attempts >= minAttempts && out.days.length >= minDays) break;
    const t = dayTotals(history.days[key], practice, intervalId, directions);
    if (t.attempts === 0) continue;
    out.attempts += t.attempts;
    out.correct += t.correct;
    out.points += t.points;
    out.maxPoints += t.maxPoints;
    out.days.push(key);
  }
  return out;
}

/**
 * Recent results each direction of the pool needs on its own: the interval's `minAttempts` split
 * among the directions (listening in mixed mode: 4 each), so mixing directions does not triple the
 * practice needed. A pool with a single direction needs all of them in that direction.
 */
export function minPerDirection(rule: MasteryRule, directionCount: number): number {
  return Math.ceil(rule.minAttempts / Math.max(1, directionCount));
}

function isSolid(r: Totals, rule: MasteryRule): boolean {
  return r.points >= rule.minScore * r.maxPoints;
}

/**
 * Every interval is mastered over the pool's `directions`:
 * - its recent results in those directions, plus the direction-less ones saved before directions were
 *   tracked, reach `minAttempts` over `minDays` days with a score of at least `minScore`;
 * - each direction alone has at least `minPerDirection` recent results with that score. Direction-less
 *   results cannot prove a direction, but never block either: a few new rounds per direction suffice.
 */
export function isMastered(
  history: StatsHistory,
  practice: Practice,
  intervals: readonly IntervalId[],
  directions: readonly Direction[],
  rule: MasteryRule = MASTERY_RULES[practice],
): boolean {
  if (intervals.length === 0 || directions.length === 0) return false;
  const perDirection = minPerDirection(rule, directions.length);
  return intervals.every((id) => {
    const all = recentResults(history, practice, id, rule.minAttempts, {
      minDays: rule.minDays,
      directions: [...directions, UNKNOWN_DIRECTION],
    });
    if (all.attempts < rule.minAttempts || all.days.length < rule.minDays || !isSolid(all, rule)) return false;
    return directions.every((direction) => {
      const r = recentResults(history, practice, id, perDirection, { directions: [direction] });
      return r.attempts >= perDirection && isSolid(r, rule);
    });
  });
}

/**
 * The next level to offer, or null (custom level, last level, or not mastered yet). `directions` are
 * those the current pool asks (`poolDirections`).
 */
export function levelUpFor(
  history: StatsHistory,
  practice: Practice,
  level: LevelSetting,
  directions: readonly Direction[],
): LevelNumber | null {
  if (level === 'custom' || level >= 4) return null;
  const intervals = practice === 'sing' ? intervalsForSingLevel(level) : intervalsForLevel(level);
  return isMastered(history, practice, intervals, directions) ? ((level + 1) as LevelNumber) : null;
}
