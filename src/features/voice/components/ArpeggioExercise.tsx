import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { ChevronDownIcon } from '../../../core/ui/components/icons';
import { chipClass } from '../../../core/ui/components/styles';
import { ARPEGGIOS } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS } from '../logic/data';
import { changeGrowth, moveTo, offered, stay } from '../logic/growth';
import type { ExerciseProps } from './ExerciseFrame';
import LevelsSheet from './LevelsSheet';
import PatternExercise from './PatternExercise';

/** Three arpeggios, each a little higher: the voice at the ending. */
const TUNE = 'M150 150C159 150 159 168 168 168H177C180 168 179 124 182 124H191C194 124 193 91 196 91H205C208 91 207 124 210 124H219C222 124 221 158 224 158H233C236 158 235 114 238 114H247C250 114 249 81 252 81H261C264 81 263 114 266 114H275C278 114 277 148 280 148H289C292 148 291 104 294 104H303C306 104 305 71 308 71H317C320 71 319 104 322 104H331C334 104 333 148 336 148H345';

/** Arpeggios: a pattern at the level of the player, who is offered the next on Ready (`growth.ts`) or chooses one in the levels sheet. */
export default function ArpeggioExercise({ store: { data, update }, ...exercise }: ExerciseProps) {
  const { t } = useI18n();
  const arpeggio = ARPEGGIOS[data.arpeggio.current];
  /** Only minor can be offered: the rule never offers the first level, and there are two. */
  const nextLevel = offered(data.arpeggio, ARPEGGIO_LEVELS);
  const [choosingLevel, setChoosingLevel] = useState(false);
  return (
    <>
      <PatternExercise
        {...exercise}
        id="arpeggio"
        pattern={arpeggio}
        tune={TUNE}
        offer={nextLevel === null ? null : {
          question: t('voice.arpeggio.offerMinor'),
          accept: t('voice.arpeggio.tryMinor'),
          onAccept: () => update(changeGrowth('arpeggio', (growth) => moveTo(growth, nextLevel))),
          onStay: () => update(changeGrowth('arpeggio', stay)),
        }}
        chip={(
          <button type="button" onClick={() => setChoosingLevel(true)} aria-haspopup="dialog" className={`${chipClass} text-base!`}>
            {t('voice.arpeggio.level', { n: arpeggio.level, mode: t(`functional.mode.${arpeggio.mode}`) })}
            <ChevronDownIcon className="-mr-1 shrink-0" />
          </button>
        )}
      />
      <LevelsSheet
        open={choosingLevel}
        level={data.arpeggio.current}
        onChoose={(level) => {
          update(changeGrowth('arpeggio', (growth) => moveTo(growth, level)));
          setChoosingLevel(false);
        }}
        onClose={() => setChoosingLevel(false)}
      />
    </>
  );
}
