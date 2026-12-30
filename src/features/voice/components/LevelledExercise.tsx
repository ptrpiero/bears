import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { ChevronDownIcon } from '../../../core/ui/components/icons';
import { chipClass } from '../../../core/ui/components/styles';
import type { Growth } from '../logic/data';
import { moveTo, offered, stay } from '../logic/growth';
import { climbable, levelInUse, type LevelPatterns } from '../logic/levels';
import LevelsSheet, { type LevelName } from './LevelsSheet';
import PatternExercise, { type PatternExerciseProps } from './PatternExercise';

/**
 * An exercise of patterns with levels, at the one of the player (`levelInUse`): the next is offered on Ready (`growth.ts`), or
 * any that fits the range is chosen in the sheet behind the chip. An exercise gives its ladder, its patterns and their words.
 */
export default function LevelledExercise<L extends string>({ title, ladder, patterns, nameOf, aboutOf, offerOf, growth, onGrowth, range, ...exercise }: Omit<PatternExerciseProps, 'pattern' | 'running' | 'help' | 'chip' | 'offer'> & {
  /** Of the sheet. */
  title: string;
  /** The levels, in order. */
  ladder: readonly L[];
  patterns: LevelPatterns<L>;
  nameOf: (level: L) => LevelName;
  /** What is said of a level in its exercise. */
  aboutOf: (level: L) => Pick<PatternExerciseProps, 'running' | 'help'>;
  /** The question that offers a level. */
  offerOf: (level: L) => string;
  growth: Growth<L>;
  /** Changes the growth of this exercise in Voice's data. */
  onGrowth: (change: (growth: Growth<L>) => Growth<L>) => void;
}) {
  const { t } = useI18n();
  const [choosing, setChoosing] = useState(false);
  const level = levelInUse(ladder, patterns, range, growth.current);
  const next = offered(growth, climbable(ladder, patterns, range, growth.current));
  const numberOf = (id: L) => ladder.indexOf(id) + 1;
  return (
    <>
      <PatternExercise
        {...exercise}
        {...aboutOf(level)}
        range={range}
        pattern={patterns[level]}
        offer={next === null ? null : {
          question: offerOf(next),
          accept: t('voice.level.accept', { n: numberOf(next) }),
          onAccept: () => onGrowth((now) => moveTo(now, next)),
          onStay: () => onGrowth(stay),
        }}
        chip={(
          <button type="button" onClick={() => setChoosing(true)} aria-haspopup="dialog" className={`${chipClass} text-base!`}>
            {t('voice.level.name', { n: numberOf(level), name: nameOf(level).name })}
            <ChevronDownIcon className="-mr-1 shrink-0" />
          </button>
        )}
      />
      <LevelsSheet
        open={choosing}
        title={title}
        ladder={ladder}
        patterns={patterns}
        nameOf={nameOf}
        range={range}
        level={level}
        onChoose={(chosen) => {
          // The one in use may stand in for a saved one that does not fit now: a tap on it changes nothing.
          if (chosen !== level) onGrowth((now) => moveTo(now, chosen));
          setChoosing(false);
        }}
        onClose={() => setChoosing(false)}
      />
    </>
  );
}
