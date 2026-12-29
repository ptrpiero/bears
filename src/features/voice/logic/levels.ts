/**
 * The levels of an exercise of patterns, in the player's range: a level is offered, chosen and sung only when its pattern
 * fits. An exercise gives its ladder (the ids in order, in `data.ts`, where they are validated) and what each one sings; the
 * number of a level is its place in the ladder. Pure, and tied to no exercise.
 */
import type { NoteRange } from '../../../core/music/logic/voices';
import { fits, type Pattern } from './pattern';

/** What each level sings. */
export type LevelPatterns<L extends string> = Readonly<Record<L, Pattern>>;

/** The levels that fit, in order. This is the ladder `growth.ts` climbs: one that does not fit is passed over. */
export function fitting<L extends string>(ladder: readonly L[], patterns: LevelPatterns<L>, range: NoteRange): L[] {
  return ladder.filter((level) => fits(range, patterns[level]));
}

/**
 * The level to sing: the saved one or, when the range has become too narrow for it, the highest lower one that fits. The saved
 * one is never rewritten, so it is back with the range. Without a range nothing can be said, and the first level is the last
 * resort: it is no wider than the narrowest range that can be measured.
 */
export function levelInUse<L extends string>(ladder: readonly L[], patterns: LevelPatterns<L>, range: NoteRange | null, saved: L): L {
  if (!range) return saved;
  return fitting(ladder.slice(0, ladder.indexOf(saved) + 1), patterns, range).at(-1) ?? ladder[0]!;
}
