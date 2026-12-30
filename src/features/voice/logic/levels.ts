/**
 * The levels of an exercise of patterns, in the player's range: a level is chosen and sung only when its pattern fits, and
 * offered only with some room around it. An exercise gives its ladder (the ids in order, in `data.ts`, where they are validated) and what each one sings; the
 * number of a level is its place in the ladder. Pure, and tied to no exercise.
 */
import type { NoteRange } from '../../../core/music/logic/voices';
import { PATTERN_SPAN } from './notes';
import { fits, spanOf, type Pattern } from './pattern';

/** How much wider (semitones) than a level the range must be to offer it: a level gained must not reach for the limits of the voice. */
const ROOM = 2;

/** What each level sings. */
export type LevelPatterns<L extends string> = Readonly<Record<L, Pattern>>;

/** The levels that fit, in order: those that can be chosen. */
export function fitting<L extends string>(ladder: readonly L[], patterns: LevelPatterns<L>, range: NoteRange): L[] {
  return ladder.filter((level) => fits(range, patterns[level]));
}

/**
 * The ladder `growth.ts` climbs from the `saved` level, if that fits: a level is offered only with `ROOM` around it, unless it
 * is no wider than the narrowest range. The others are passed over.
 */
export function climbable<L extends string>(ladder: readonly L[], patterns: LevelPatterns<L>, range: NoteRange, saved: L): L[] {
  const roomy = (level: L) => spanOf(patterns[level]) <= Math.max(PATTERN_SPAN, range.high - range.low - ROOM);
  return fitting(ladder, patterns, range).filter((level) => level === saved || roomy(level));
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
