import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { useSpokenDegree } from './useDegreeName';
import OptionSheet from '../../../core/ui/components/OptionSheet';
import StartButton from '../../../core/ui/components/StartButton';
import { chipClass } from '../../../core/ui/components/chips';
import { PracticeToggle, SingSetup } from '../../../core/ui/components/PracticeChoice';
import type { Practice, Settings } from '../../../core/settings/logic/settings';
import CustomDegreesSheet from './CustomDegreesSheet';
import { hasAltered, type DegreeId } from '../logic/degrees';
import type { CustomSet } from '../logic/data';
import {
  CHORD_LEVEL_IDS,
  CHORD_LEVELS,
  chordLevelHint,
  customSpec,
  degreesHint,
  FUNCTIONAL_LEVEL_IDS,
  FUNCTIONAL_LEVELS,
  isChordLevel,
  isFunctionalLevel,
  isMelodyLevel,
  playableLevel,
  MELODY_LEVEL_IDS,
  MELODY_LEVELS,
  type ChordLevel,
  type FunctionalLevelSpec,
  type MelodyLevel,
} from '../logic/levels';

interface DegreesPageProps {
  /** The chosen level (the functional store's). */
  level: number;
  onLevelChange: (level: number) => void;
  /** The custom degree set (the functional store's), or null: none chosen yet. */
  custom: CustomSet | null;
  /** Chooses the custom set with these degrees as the level asked. */
  onCustomChange: (degrees: readonly DegreeId[]) => void;
  /** The chosen practice (the functional store's): name the degree heard, or sing the degree asked. */
  practice: Practice;
  onPracticeChange: (practice: Practice) => void;
  /** The chosen melody level (the functional store's), or null for single degrees. */
  melody: MelodyLevel | null;
  onMelodyChange: (melody: MelodyLevel | null) => void;
  /** The chosen chord level (the functional store's), or null: degrees or melodies. */
  chord: ChordLevel | null;
  onChordChange: (chord: ChordLevel) => void;
  /** The voices of the settings: in Sing they set the range of the sung degree (shared with Training's chips). */
  voices: Settings['voices'];
  onVoicesChange: (voices: Settings['voices']) => void;
  onStart: () => void;
}

/**
 * The Degrees page of the home pager: an `sr-only` heading, the same Start
 * circle as Training (`StartButton`, which also shows the audio-unsupported alert) and one "Level N" chip that
 * opens an `OptionSheet` with the levels, each hinting its degrees as numbers (`levelDegreesHint`, with ♭ and ♯ for the altered ones), plus one word for a minor or a wide-register level. Above
 * the circle, the Listen / Sing toggle of Training (`PracticeToggle`, phase 4, story #144: it never starts the
 * microphone, Start does); in Sing the voice chips follow the level chip (`SingSetup`, the settings' voices, which set
 * the range). The page keeps no state besides the sheet; the level and the practice live in the functional store. In
 * short landscape the toggle, the circle and the chips sit side by side, like Training's.
 *
 * "Custom" closes the level list (#139, decision D33): choosing it, also when it already is the level, makes the custom set
 * the level asked and opens `CustomDegreesSheet`, where the degrees are toggled; a numbered level switches it off but keeps
 * the degrees. Its hint is its degrees, with the mode word of a minor set and "Wide" of a wide one, like the levels'.
 *
 * In Listen a second chip picks the melodies (#142, decision D23): "1 note" (single degrees) or "Melody 1" to
 * "Melody 3", each hinting its number of notes ("3 notes · Leaps" for M3), in an `OptionSheet` titled "Notes". The
 * level keeps giving the degrees and the mode. Sing has no melodies, so the chip is not shown there.
 *
 * The same chip picks the chords (#143, decision D25): "Chords 1" to "Chords 5" follow the melodies in the sheet (now
 * titled "Questions"), each hinting its chords as Roman numerals ("I IV V"; "· Inversions" at C4, "· Minor" at C5;
 * screen readers hear the roots as degrees, "1, 4, 5"). A chord level gives the chords and the mode on its own, so in
 * Listen the level chip is hidden while chords are chosen; Sing shows it as before (no chords there).
 */
export default function DegreesPage({
  level,
  onLevelChange,
  custom,
  onCustomChange,
  practice,
  onPracticeChange,
  melody,
  onMelodyChange,
  chord,
  onChordChange,
  voices,
  onVoicesChange,
  onStart,
}: DegreesPageProps) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  const [sheet, setSheet] = useState<'level' | 'melody' | 'custom' | null>(null);
  // Closes only the given sheet: picking "Custom" in the level sheet opens the degrees sheet as it closes.
  const closeSheet = (which: 'level' | 'melody' | 'custom') => setSheet((s) => (s === which ? null : s));
  const singleNote = t.plural('functional.melody.notes', 1, { n: 1 });
  const melodyName = (m: MelodyLevel | null) => (m === null ? singleNote : t('functional.melody.n', { n: m }));
  const chordName = (c: ChordLevel) => t('functional.chords.n', { n: c });
  const chords = practice === 'choose' && chord !== null;
  // One word after the chords tells C4 (inversions) and C5 (minor) apart.
  const chordHint = (c: ChordLevel, chordList: string) => {
    const { mode, inversions } = CHORD_LEVELS[c];
    const word = inversions ? t('functional.chords.inversions') : mode === 'minor' ? t('functional.mode.minor') : null;
    return word === null ? chordList : t('functional.levelHint', { degrees: chordList, word });
  };
  const melodyHint = (m: MelodyLevel) => {
    const { notes, maxLeap } = MELODY_LEVELS[m];
    const count = t.plural('functional.melody.notes', notes, { n: notes });
    return maxLeap === Infinity ? t('functional.levelHint', { degrees: count, word: t('functional.melody.leaps') }) : count;
  };
  const levelName = (n: number) => t('level.n', { n });
  // One word after the degrees tells a level apart: the mode for the minor levels, the wide register for levels 4, 7 and 8
  // (level 3 has the same `1–7` as level 4).
  const levelHint = ({ mode, register }: FunctionalLevelSpec, degrees: string) => {
    const words = [mode === 'minor' ? t('functional.mode.minor') : null, register === 'wide' ? t('functional.level.wide') : null];
    return words.filter((w) => w !== null).reduce((hint, word) => t('functional.levelHint', { degrees: hint, word }), degrees);
  };
  // Screen readers get the altered degrees in words ("1, 2, flat 3, 4, 5"), never the ♭ or ♯ glyph.
  const spokenHint = (spec: FunctionalLevelSpec) => levelHint(spec, spec.degrees.map(spokenDegree).join(', '));
  const customActive = custom?.active === true;
  const customDegrees = custom?.degrees ?? FUNCTIONAL_LEVELS[playableLevel(level)].degrees;
  const customLevel = customSpec(customDegrees);
  const levelOption = (value: string, label: string, spec: FunctionalLevelSpec) => ({
    value,
    label,
    hint: levelHint(spec, degreesHint(spec.degrees)),
    ...(hasAltered(spec.degrees) && { hintSpoken: spokenHint(spec) }),
  });
  return (
    <section
      aria-labelledby="degrees-title"
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-6 text-center sm:gap-10 sm:py-8 short-landscape:max-w-2xl short-landscape:flex-row short-landscape:gap-8 short-landscape:py-2 short-portrait:justify-center-safe short-portrait:gap-4 short-portrait:py-3"
    >
      <h2 id="degrees-title" className="sr-only">
        {t('functional.title')}
      </h2>

      <PracticeToggle value={practice} onChange={onPracticeChange} />

      <StartButton onStart={onStart} />

      <div className="flex w-full flex-col items-center gap-3 short-landscape:w-60">
        <div role="group" className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          {!chords && (
            <button type="button" onClick={() => setSheet('level')} aria-haspopup="dialog" className={chipClass}>
              {customActive ? t('level.custom') : levelName(level)}
            </button>
          )}
          {practice === 'choose' && (
            <button type="button" onClick={() => setSheet('melody')} aria-haspopup="dialog" className={chipClass}>
              {chord !== null ? chordName(chord) : melodyName(melody)}
            </button>
          )}
        </div>
        {practice === 'sing' && <SingSetup voices={voices} onChange={onVoicesChange} />}
      </div>

      <OptionSheet
        open={sheet === 'level'}
        title={t('start.level')}
        value={customActive ? 'custom' : String(level)}
        options={[
          ...FUNCTIONAL_LEVEL_IDS.map((l) => levelOption(String(l), levelName(l), FUNCTIONAL_LEVELS[l])),
          levelOption('custom', t('level.custom'), customLevel),
        ]}
        onSelect={(v) => {
          if (v === 'custom') {
            onCustomChange(customDegrees);
            setSheet('custom');
            return;
          }
          const next = Number(v);
          if (isFunctionalLevel(next) && (next !== level || customActive)) onLevelChange(next);
        }}
        onClose={() => closeSheet('level')}
      />

      <CustomDegreesSheet open={sheet === 'custom'} selected={customDegrees} onChange={onCustomChange} onClose={() => closeSheet('custom')} />

      <OptionSheet
        open={sheet === 'melody'}
        title={t('functional.melody.title')}
        value={chord !== null ? `c${chord}` : String(melody ?? 0)}
        options={[
          { value: '0', label: singleNote },
          ...MELODY_LEVEL_IDS.map((m) => ({ value: String(m), label: melodyName(m), hint: melodyHint(m) })),
          ...CHORD_LEVEL_IDS.map((c) => ({
            value: `c${c}`,
            label: chordName(c),
            hint: chordHint(c, chordLevelHint(c)),
            hintSpoken: chordHint(c, CHORD_LEVELS[c].roots.map(spokenDegree).join(', ')),
          })),
        ]}
        onSelect={(v) => {
          // `c2`: a chord level; `2`: a melody level; `0`: single degrees.
          const next = Number(v.replace(/^c/, ''));
          if (v.startsWith('c')) {
            if (isChordLevel(next)) onChordChange(next);
          } else onMelodyChange(isMelodyLevel(next) ? next : null);
        }}
        onClose={() => closeSheet('melody')}
      />
    </section>
  );
}
