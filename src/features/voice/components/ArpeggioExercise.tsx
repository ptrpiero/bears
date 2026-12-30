import { useI18n } from '../../../core/i18n';
import { ARPEGGIOS } from '../logic/arpeggio';
import { suited } from '../logic/mix';
import type { ExerciseProps } from './ExerciseFrame';
import PatternExercise from './PatternExercise';

/** Three arpeggios, each a little higher: the voice at the ending. */
const TUNE = 'M150 150C159 150 159 168 168 168H177C180 168 179 124 182 124H191C194 124 193 91 196 91H205C208 91 207 124 210 124H219C222 124 221 158 224 158H233C236 158 235 114 238 114H247C250 114 249 81 252 81H261C264 81 263 114 266 114H275C278 114 277 148 280 148H289C292 148 291 104 294 104H303C306 104 305 71 308 71H317C320 71 319 104 322 104H331C334 104 333 148 336 148H345';

/**
 * Arpeggios: major and minor, in root position and in their inversions, mixed. From Start on the title says which one: the
 * mode, or the inversion, whose mode the picture shows. Both do not fit on one line, and a second would move the picture.
 */
export default function ArpeggioExercise(props: Omit<ExerciseProps, 'store'>) {
  const { t } = useI18n();
  return (
    <PatternExercise
      {...props}
      id="arpeggio"
      tune={TUNE}
      patterns={suited(Object.values(ARPEGGIOS), props.range)}
      running={({ mode, inversion }) => (inversion ? t(`voice.arpeggio.${inversion}`) : t(`functional.mode.${mode}`))}
      help={() => t('voice.arpeggio.help')}
    />
  );
}
