import { useState } from 'react';
import { useI18n } from '../../i18n';
import { useSpokenDegree } from './useDegreeName';
import OptionSheet from '../../components/OptionSheet';
import StartButton from '../../components/StartButton';
import { chipClass } from '../../components/chips';
import { PracticeToggle, SingSetup } from '../../components/PracticeChoice';
import type { Practice, Settings } from '../../logic/settings';
import { isDiatonic } from '../logic/degrees';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel, levelDegreesHint, type FunctionalLevel } from '../logic/levels';

interface DegreesPageProps {
  /** The chosen level (the functional store's). */
  level: number;
  onLevelChange: (level: number) => void;
  /** The chosen practice (the functional store's): name the degree heard, or sing the degree asked. */
  practice: Practice;
  onPracticeChange: (practice: Practice) => void;
  /** The voices of the settings: in Sing they set the range of the sung degree (shared with Training's chips). */
  voices: Settings['voices'];
  onVoicesChange: (voices: Settings['voices']) => void;
  onStart: () => void;
}

/**
 * The Degrees page of the home pager (behind the `degrees` feature flag): an `sr-only` heading, the same Start
 * circle as Training (`StartButton`, which also shows the audio-unsupported alert) and one "Level N" chip that
 * opens an `OptionSheet` with the levels, each hinting its degrees as numbers (`levelDegreesHint`, with ♭ and ♯ for the altered ones), plus one word for a minor or a wide-register level. Above
 * the circle, the Listen / Sing toggle of Training (`PracticeToggle`, phase 4, story #144: it never starts the
 * microphone, Start does); in Sing the voice chips follow the level chip (`SingSetup`, the settings' voices, which set
 * the range). The page keeps no state besides the sheet; the level and the practice live in the functional store. In
 * short landscape the toggle, the circle and the chips sit side by side, like Training's.
 */
export default function DegreesPage({ level, onLevelChange, practice, onPracticeChange, voices, onVoicesChange, onStart }: DegreesPageProps) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  const [sheetOpen, setSheetOpen] = useState(false);
  const levelName = (n: number) => t('level.n', { n });
  // One word after the degrees tells a level apart: the mode for the minor levels, the wide register for level 4 (level 3
  // has the same `1–7`).
  const levelHint = (l: FunctionalLevel, degrees: string) => {
    const { mode, register } = FUNCTIONAL_LEVELS[l];
    const words = [mode === 'minor' ? t('functional.mode.minor') : null, register === 'wide' ? t('functional.level.wide') : null];
    return words.filter((w) => w !== null).reduce((hint, word) => t('functional.levelHint', { degrees: hint, word }), degrees);
  };
  // Screen readers get the altered degrees in words ("1, 2, flat 3, 4, 5"), never the ♭ or ♯ glyph.
  const hasAccidental = (l: FunctionalLevel) => !FUNCTIONAL_LEVELS[l].degrees.every(isDiatonic);
  const spokenHint = (l: FunctionalLevel) => levelHint(l, FUNCTIONAL_LEVELS[l].degrees.map(spokenDegree).join(', '));
  return (
    <section
      aria-labelledby="degrees-title"
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-6 text-center sm:gap-10 sm:py-8 short-landscape:max-w-2xl short-landscape:flex-row short-landscape:gap-8 short-landscape:py-2"
    >
      <h2 id="degrees-title" className="sr-only">
        {t('functional.title')}
      </h2>

      <PracticeToggle value={practice} onChange={onPracticeChange} />

      <StartButton onStart={onStart} />

      <div className="flex w-full flex-col items-center gap-3 short-landscape:w-60">
        <div role="group" className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className={chipClass}>
            {levelName(level)}
          </button>
        </div>
        {practice === 'sing' && <SingSetup voices={voices} onChange={onVoicesChange} />}
      </div>

      <OptionSheet
        open={sheetOpen}
        title={t('start.level')}
        value={String(level)}
        options={FUNCTIONAL_LEVEL_IDS.map((l) => ({ value: String(l), label: levelName(l), hint: levelHint(l, levelDegreesHint(l)), ...(hasAccidental(l) && { hintSpoken: spokenHint(l) }) }))}
        onSelect={(v) => {
          const next = Number(v);
          if (isFunctionalLevel(next) && next !== level) onLevelChange(next);
        }}
        onClose={() => setSheetOpen(false)}
      />
    </section>
  );
}
