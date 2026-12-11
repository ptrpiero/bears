import type { LevelSetting } from './levels';
import type { Points } from './points';

export * from './points';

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
