/** The clock of everything sung in Voice, and how an interruption shows on it. */

/** How often the clock is read (ms). The microphone's frames come at the same pace. */
export const TICK_MS = 50;
/**
 * The microphone gives a frame at every tick, with or without a voice. After this long without any it was interrupted (a
 * call, another app), even if it has not said so yet. Far shorter than the silence that ends a turn.
 */
export const LOST_MS = 300;
/** A tick this late (ms) says that the page hung, not that the microphone did: the frame may be right behind it. */
const LATEST_TICK_MS = 2 * TICK_MS;

/** How long the microphone has given no frame, at a tick `sinceTick` ms after the one before. */
export function deafFor(before: number, sinceTick: number): number {
  return before + Math.min(sinceTick, LATEST_TICK_MS);
}
