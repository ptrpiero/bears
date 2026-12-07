import type { LevelSetting } from './levels';

/**
 * Graded singing score: 3 = right at the first attempt without hints, 2 = right within three
 * attempts without hints, 1 = right with hints, 0 = never right, skipped or right after the third
 * attempt (the user can keep trying, but the score no longer improves).
 */
export type Points = 0 | 1 | 2 | 3;

export const MAX_POINTS = 3;
/** Attempts that can still earn points. */
export const SCORED_ATTEMPTS = 3;

/** Progress of the current round. */
export interface RoundProgress {
  /** Evaluated attempts (with at least one note heard). */
  attempts: number;
  /** At least one hint was used. */
  helped: boolean;
  /** Points awarded at the first hit, or null until the round is hit. */
  points: Points | null;
}

export const EMPTY_PROGRESS: Readonly<RoundProgress> = Object.freeze({ attempts: 0, helped: false, points: null });

/** Points for a hit at attempt `attempt` (counted from 1). */
export function pointsFor(attempt: number, helped: boolean): Points {
  if (attempt > SCORED_ATTEMPTS) return 0;
  if (helped) return 1;
  return attempt === 1 ? 3 : 2;
}

/** Points still available before the next attempt. */
export function availablePoints(progress: RoundProgress): Points {
  if (progress.points !== null) return progress.points;
  return pointsFor(progress.attempts + 1, progress.helped);
}

/** Records an evaluated attempt. After the first hit, attempts no longer change the points. */
export function afterAttempt(progress: RoundProgress, hit: boolean): RoundProgress {
  const attempts = progress.attempts + 1;
  if (progress.points !== null || !hit) return { ...progress, attempts };
  return { ...progress, attempts, points: pointsFor(attempts, progress.helped) };
}

/** Records the use of a hint (no effect once the round is hit). */
export function afterHelp(progress: RoundProgress): RoundProgress {
  return progress.points !== null || progress.helped ? progress : { ...progress, helped: true };
}

/** Final points of the round when it is left. */
export function finalPoints(progress: RoundProgress): Points {
  return progress.points ?? 0;
}

/** Recent rounds considered for the suggestion to go down a level. */
export const STRUGGLE_WINDOW = 4;
/** Maximum points, over the last STRUGGLE_WINDOW rounds, at or below which the previous level is suggested. */
export const STRUGGLE_MAX_POINTS = 3;

/** Progress of the singing session, in memory only. */
export interface SingSession {
  /** Level the data refer to: changing level starts again from zero. */
  level: LevelSetting;
  /** Points of the latest rounds, oldest first. */
  recent: Points[];
  /** Rounds in a row with at least 2 points. */
  run: number;
  /** Descending unlocked (level 2). */
  descendingUnlocked: boolean;
}

export function newSingSession(level: LevelSetting): SingSession {
  return { level, recent: [], run: 0, descendingUnlocked: false };
}

/** Updates the session with the points of a finished round; `unlockRun` successes in a row unlock descending. */
export function recordSingRound(session: SingSession, level: LevelSetting, points: Points, unlockRun: number): SingSession {
  const base = session.level === level ? session : newSingSession(level);
  const run = points >= 2 ? base.run + 1 : 0;
  return {
    level,
    recent: [...base.recent, points].slice(-STRUGGLE_WINDOW),
    run,
    descendingUnlocked: base.descendingUnlocked || run >= unlockRun,
  };
}

/** Few points over the level's latest rounds: the previous level is gently suggested. */
export function isStruggling(session: SingSession, level: LevelSetting): boolean {
  if (session.level !== level || session.recent.length < STRUGGLE_WINDOW) return false;
  return session.recent.reduce<number>((sum, p) => sum + p, 0) <= STRUGGLE_MAX_POINTS;
}

/** "Stay here": the suggestion disappears and counting starts again. */
export function dismissStruggle(session: SingSession): SingSession {
  return { ...session, recent: [] };
}
