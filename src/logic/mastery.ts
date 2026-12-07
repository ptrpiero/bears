import type { IntervalId } from './intervals';
import { intervalsForLevel, intervalsForSingLevel, type LevelNumber, type LevelSetting } from './levels';
import { dayTotals, type StatsHistory, type Totals } from './stats';
import type { Practice } from '../storage';

/**
 * When a level counts as mastered: every interval of the level has at least `minAttempts` recent
 * results with a score of at least `minScore` (listening: right answers; singing: stars out of 3),
 * and those results span at least `minDays` different days, so one lucky session is not enough.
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

/**
 * Most recent results of one interval, going back day by day until at least `minAttempts`
 * results are collected (stats are aggregated per day, so the last day may add a few more).
 */
export function recentResults(
  history: StatsHistory,
  practice: Practice,
  intervalId: IntervalId,
  minAttempts: number,
): RecentResult {
  const out: RecentResult = { attempts: 0, correct: 0, points: 0, maxPoints: 0, days: [] };
  const keys = Object.keys(history.days).sort().reverse();
  for (const key of keys) {
    if (out.attempts >= minAttempts) break;
    const t = dayTotals(history.days[key], practice, intervalId);
    if (t.attempts === 0) continue;
    out.attempts += t.attempts;
    out.correct += t.correct;
    out.points += t.points;
    out.maxPoints += t.maxPoints;
    out.days.push(key);
  }
  return out;
}

export function isMastered(
  history: StatsHistory,
  practice: Practice,
  intervals: readonly IntervalId[],
  rule: MasteryRule = MASTERY_RULES[practice],
): boolean {
  if (intervals.length === 0) return false;
  const days = new Set<string>();
  for (const id of intervals) {
    const r = recentResults(history, practice, id, rule.minAttempts);
    if (r.attempts < rule.minAttempts || r.points < rule.minScore * r.maxPoints) return false;
    for (const d of r.days) days.add(d);
  }
  return days.size >= rule.minDays;
}

/** The next level to offer, or null (custom level, last level, or not mastered yet). */
export function levelUpFor(history: StatsHistory, practice: Practice, level: LevelSetting): LevelNumber | null {
  if (level === 'custom' || level >= 4) return null;
  const intervals = practice === 'sing' ? intervalsForSingLevel(level) : intervalsForLevel(level);
  return isMastered(history, practice, intervals) ? ((level + 1) as LevelNumber) : null;
}
