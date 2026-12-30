import { useI18n } from '../../../core/i18n';
import { LEAP_LEVELS } from '../logic/data';
import { changeGrowth } from '../logic/growth';
import { LEAPS } from '../logic/leaps';
import type { ExerciseProps } from './ExerciseFrame';
import LevelledExercise from './LevelledExercise';

/** Two patterns of fourths, the second a little higher: the voice at the ending. */
const TUNE = 'M150 150C159 150 159 168 168 168H180C184 168 182 113 186 113H198C202 113 200 146 204 146H216C220 146 218 91 222 91H234C238 91 236 168 240 168H252C256 168 254 156 258 156H270C274 156 272 101 276 101H288C292 101 290 134 294 134H306C310 134 308 79 312 79H324C328 79 326 156 330 156H342';

/**
 * Leaps: fourths, then fifths. A level is called by its interval, never major: without a 3 its notes have no mode to hear. The
 * interval is the title while it is heard and sung, so that the sound gets its name.
 */
export default function LeapsExercise({ store: { data, update }, ...exercise }: ExerciseProps) {
  const { t } = useI18n();
  return (
    <LevelledExercise
      {...exercise}
      id="leaps"
      title={t('voice.leaps.title')}
      tune={TUNE}
      ladder={LEAP_LEVELS}
      patterns={LEAPS}
      nameOf={(level) => ({ name: t(`voice.leaps.${level}`) })}
      aboutOf={(level) => ({ running: t(`voice.leaps.${level}`), help: t(`voice.leaps.help.${level}`) })}
      // Only fifths are ever offered.
      offerOf={() => t('voice.leaps.offer')}
      growth={data.leaps}
      onGrowth={(change) => update(changeGrowth('leaps', change))}
    />
  );
}
