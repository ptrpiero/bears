import type { IntervalId } from '../logic/intervals';
import type { LevelSetting } from '../logic/levels';
import type { Direction, Mode } from '../logic/modes';
import type { TFunction } from './index';

export const intervalName = (t: TFunction, id: IntervalId): string => t(`interval.${id}.name`);
export const intervalShort = (t: TFunction, id: IntervalId): string => t(`interval.${id}.short`);
export const modeLabel = (t: TFunction, mode: Mode): string => t(`mode.${mode}`);
export const directionLabel = (t: TFunction, d: Direction): string => t(`direction.${d}`);
export const levelLabel = (t: TFunction, level: LevelSetting): string =>
  level === 'custom' ? t('level.custom') : t('level.n', { n: level });
export const semitoneLabel = (t: TFunction, n: number): string =>
  t(n === 1 ? 'answers.semitone.one' : 'answers.semitone.other', { n });
