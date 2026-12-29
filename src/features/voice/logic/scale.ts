/** The scale: five notes up and back, the pattern of the exercise and, faster, of the last step of the warm-up (`warmUp.ts`). */
import type { Pattern } from './pattern';

/** One note a beat: slow enough to place each one, and still one breath. */
export const SCALE: Pattern = { tempo: 88, stepwise: true, degrees: ['1', '2', '3', '4', '5', '4', '3', '2', '1'] };
