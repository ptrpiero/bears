/**
 * The introductory rounds: while a learner has recorded fewer than `INTRO_ROUNDS` in a practice, the exercise adds one
 * quiet line of help (what can be replayed, where home is). It derives from the statistics, so nothing is stored.
 */
export const INTRO_ROUNDS = 5;

/** Whether the round on screen is introductory. `recorded` includes it once it is `answered`, so it stays so to its end. */
export function isIntroRound(recorded: number, answered: boolean): boolean {
  return recorded - (answered ? 1 : 0) < INTRO_ROUNDS;
}
