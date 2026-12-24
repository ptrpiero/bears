import type { TFunction } from '../../../core/i18n';
import type { Mode } from '../../../core/music/logic/degrees';
import { FUNCTIONAL_LEVELS, isFunctionalLevel } from '../logic/levels';

/** The words of a level offer. One that changes the mode names it ("ready for minor level 5"), so the switch from major to minor is never silent. */
export function offerMessage(t: TFunction, { level, kind }: { level: number; kind: 'down' | 'up' }, mode: Mode): string {
  const offered = isFunctionalLevel(level) ? FUNCTIONAL_LEVELS[level].mode : mode;
  const key = kind === 'up' ? 'exercise.levelUp' : 'exercise.suggestion';
  return offered === mode ? t(key, { n: level }) : t(`${key}Mode`, { n: level, mode: t(`functional.mode.${offered}`) });
}
