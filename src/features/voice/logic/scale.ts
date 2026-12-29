/** The scale: five notes up and back, the pattern of the exercise and, faster, of the last step of the warm-up (`warmUp.ts`). */
import type { Pattern } from './pattern';

/**
 * One note a beat: slow enough to place each one, and still one breath. Nine notes all in tune ask much more than five, so each
 * has more room; the bands of the 3 and the 4, a semitone apart, still do not touch.
 */
export const SCALE: Pattern = { tempo: 88, stepwise: true, tolerance: 45, degrees: ['1', '2', '3', '4', '5', '4', '3', '2', '1'] };
