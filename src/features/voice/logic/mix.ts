/**
 * What an exercise with several patterns sings: all the ones that suit the player's range, mixed. There are no levels: nothing
 * is chosen, unlocked or remembered. Pure, and tied to no exercise.
 */
import type { NoteRange } from '../../../core/music/logic/voices';
import { PATTERN_SPAN } from './notes';
import { spanOf, type Pattern } from './pattern';

/** How much wider (semitones) than a wide pattern the range must be to sing it: nobody chose it, so it must not reach for the limits of the voice. */
const ROOM = 2;

/**
 * The patterns no wider than a fifth, or with `ROOM` around them, in the order given. In a range narrower than all, which
 * cannot be measured, the first one is the last resort.
 */
export function suited<P extends Pattern>(patterns: readonly P[], { low, high }: NoteRange): P[] {
  const widest = Math.min(high - low, Math.max(PATTERN_SPAN, high - low - ROOM));
  const some = patterns.filter((pattern) => spanOf(pattern) <= widest);
  return some.length > 0 ? some : patterns.slice(0, 1);
}

/** A copy in random order (Fisher–Yates). `rng` is like `Math.random`. */
export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
