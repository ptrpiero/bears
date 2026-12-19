/**
 * The points of a sung round, shared by every singing exercise (intervals and degrees): a graded score from the
 * attempts and hints of a round (`RoundProgress`), with no knowledge of what is sung. The interval domain's
 * session rules (`SingSession`, descending unlock) stay in `score.ts`, which re-exports this module.
 */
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

/** Whether using a hint now would still cost stars: nothing is fixed yet, none was used, and more than one star is in reach. */
export function hintCostsStars(progress: RoundProgress): boolean {
  return progress.points === null && !progress.helped && availablePoints(progress) > 1;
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
