import type { HeldInterval } from '../music/logic/piano';
import type { IntervalId } from '../intervals/logic/intervals';
import type { LevelSetting } from '../intervals/logic/levels';
import type { Direction, Mode } from '../intervals/logic/modes';
import type { TFunction } from './translations';

export const intervalName = (t: TFunction, id: IntervalId): string => t(`interval.${id}.name`);
export const intervalShort = (t: TFunction, id: IntervalId): string => t(`interval.${id}.short`);
export const modeLabel = (t: TFunction, mode: Mode): string => t(`mode.${mode}`);
export const directionLabel = (t: TFunction, d: Direction): string => t(`direction.${d}`);
export const levelLabel = (t: TFunction, level: LevelSetting): string =>
  level === 'custom' ? t('level.custom') : t('level.n', { n: level });
export const semitoneLabel = (t: TFunction, n: number): string =>
  t.plural('answers.semitone', n);

/** Localized Piano readout, including named compounds and the fallback beyond two octaves. */
export function pianoIntervalName(t: TFunction, interval: HeldInterval): string {
  if ('compound' in interval) return t(`piano.compound.${interval.compound}`);
  const name = intervalName(t, interval.intervalId);
  return interval.octaves > 0 ? `${name} ${t('piano.plusOctaves', { n: interval.octaves })}` : name;
}
