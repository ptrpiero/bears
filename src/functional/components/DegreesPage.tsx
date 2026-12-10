import { useState } from 'react';
import { useI18n } from '../../i18n';
import OptionSheet from '../../components/OptionSheet';
import StartButton from '../../components/StartButton';
import { chipClass } from '../../components/chips';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel, levelDegreesHint, type FunctionalLevel } from '../logic/levels';

interface DegreesPageProps {
  /** The chosen level (the functional store's). */
  level: number;
  onLevelChange: (level: number) => void;
  onStart: () => void;
}

/**
 * The Degrees page of the home pager (behind the `degrees` feature flag): an `sr-only` heading, the same Start
 * circle as Training (`StartButton`, which also shows the audio-unsupported alert) and one "Level N" chip that
 * opens an `OptionSheet` with the levels, each hinting its degrees as numbers (`levelDegreesHint`), plus one word for a wide-register level. The page keeps
 * no state besides the sheet; the level lives in the functional store. In short landscape the circle and the chip
 * sit side by side, like Training's. No Listen/Sing toggle until phase 4.
 */
export default function DegreesPage({ level, onLevelChange, onStart }: DegreesPageProps) {
  const { t } = useI18n();
  const [sheetOpen, setSheetOpen] = useState(false);
  const levelName = (n: number) => t('level.n', { n });
  // The wide register's levels add one word to the degrees, so level 4 reads differently from level 3 (both `1–7`).
  const levelHint = (l: FunctionalLevel) =>
    FUNCTIONAL_LEVELS[l].register === 'wide' ? `${levelDegreesHint(l)} · ${t('functional.level.wide')}` : levelDegreesHint(l);
  return (
    <section
      aria-labelledby="degrees-title"
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-6 text-center sm:gap-10 sm:py-8 short-landscape:max-w-2xl short-landscape:flex-row short-landscape:gap-8 short-landscape:py-2"
    >
      <h2 id="degrees-title" className="sr-only">
        {t('functional.title')}
      </h2>

      <StartButton onStart={onStart} />

      <div className="flex w-full flex-col items-center gap-3 short-landscape:w-60">
        <div role="group" className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className={chipClass}>
            {levelName(level)}
          </button>
        </div>
      </div>

      <OptionSheet
        open={sheetOpen}
        title={t('start.level')}
        value={String(level)}
        options={FUNCTIONAL_LEVEL_IDS.map((l) => ({ value: String(l), label: levelName(l), hint: levelHint(l) }))}
        onSelect={(v) => {
          const next = Number(v);
          if (isFunctionalLevel(next) && next !== level) onLevelChange(next);
        }}
        onClose={() => setSheetOpen(false)}
      />
    </section>
  );
}
