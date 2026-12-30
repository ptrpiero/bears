import { useI18n } from '../../../core/i18n';
import { SCALE } from '../logic/scale';
import type { ExerciseProps } from './ExerciseFrame';
import PatternExercise from './PatternExercise';

/** One scale, up and back: the voice at the ending. */
const TUNE = 'M150 150C155 150 154 168 159 168H172C177 168 176 146 181 146H194C199 146 198 124 203 124H216C221 124 220 113 225 113H238C243 113 242 91 247 91H260C265 91 264 113 269 113H282C287 113 286 124 291 124H304C309 124 308 146 313 146H326C331 146 330 168 335 168H348';

/** The scale: five notes up and back, in major. It has no levels, so there is nothing to choose and nothing to remember. */
export default function ScaleExercise(props: Omit<ExerciseProps, 'store'>) {
  const { t } = useI18n();
  return <PatternExercise {...props} id="scale" help={t('voice.scale.help')} pattern={SCALE} tune={TUNE} />;
}
