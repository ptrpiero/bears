import type { LevelSetting } from './levels';
import type { Points } from './points';

export * from './points';

/** Progress of the singing session, in memory only. */
export interface SingSession {
  /** Level the data refer to: changing level starts again from zero. */
  level: LevelSetting;
  /** Rounds in a row with at least 2 points. */
  run: number;
  /** Descending unlocked (level 2). */
  descendingUnlocked: boolean;
}

export function newSingSession(level: LevelSetting): SingSession {
  return { level, run: 0, descendingUnlocked: false };
}

/** Updates the session with the points of a finished round; `unlockRun` successes in a row unlock descending. */
export function recordSingRound(session: SingSession, level: LevelSetting, points: Points, unlockRun: number): SingSession {
  const base = session.level === level ? session : newSingSession(level);
  const run = points >= 2 ? base.run + 1 : 0;
  return {
    level,
    run,
    descendingUnlocked: base.descendingUnlocked || run >= unlockRun,
  };
}
