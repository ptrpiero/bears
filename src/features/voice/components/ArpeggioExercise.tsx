import { useI18n } from '../../../core/i18n';
import { ARPEGGIOS } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS } from '../logic/data';
import { changeGrowth } from '../logic/growth';
import type { ExerciseProps } from './ExerciseFrame';
import LevelledExercise from './LevelledExercise';

/** Three arpeggios, each a little higher: the voice at the ending. */
const TUNE = 'M150 150C159 150 159 168 168 168H177C180 168 179 124 182 124H191C194 124 193 91 196 91H205C208 91 207 124 210 124H219C222 124 221 158 224 158H233C236 158 235 114 238 114H247C250 114 249 81 252 81H261C264 81 263 114 266 114H275C278 114 277 148 280 148H289C292 148 291 104 294 104H303C306 104 305 71 308 71H317C320 71 319 104 322 104H331C334 104 333 148 336 148H345';

/** Arpeggios: major and minor, then their inversions. */
export default function ArpeggioExercise({ store: { data, update }, ...exercise }: ExerciseProps) {
  const { t } = useI18n();
  return (
    <LevelledExercise
      {...exercise}
      id="arpeggio"
      title={t('voice.arpeggio.title')}
      tune={TUNE}
      ladder={ARPEGGIO_LEVELS}
      patterns={ARPEGGIOS}
      nameOf={(level) => {
        const { mode, inversion } = ARPEGGIOS[level];
        return { name: t(`functional.mode.${mode}`), detail: inversion && t(`voice.arpeggio.${inversion}`) };
      }}
      aboutOf={() => ({ help: t('voice.arpeggio.help') })}
      // The first level is never offered.
      offerOf={(level) => (level === 'major' ? '' : t(`voice.arpeggio.offer.${level}`))}
      growth={data.arpeggio}
      onGrowth={(change) => update(changeGrowth('arpeggio', change))}
    />
  );
}
