/** How close a goal reached by rounds is. Pure and domain-neutral: each domain's mastery rules say what to count. */

export interface Progress {
  /** From 0 to 1; 1 only when nothing is missing. */
  value: number;
  /** The rounds left, while rounds are what is missing; null when it is something else, or nothing. */
  left: number | null;
}

/**
 * `rounds` played of the `window` the goal needs at least. Null before the first one. With the window full but something
 * else still missing (`reached` false), the value stops one round short of full.
 */
export function progressToward(rounds: number, window: number, reached: boolean): Progress | null {
  if (rounds === 0) return null;
  if (reached) return { value: 1, left: null };
  return rounds < window ? { value: rounds / window, left: window - rounds } : { value: (window - 1) / window, left: null };
}
