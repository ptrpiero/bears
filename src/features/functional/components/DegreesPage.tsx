import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { useSpokenDegree } from './useDegreeName';
import OptionSheet from '../../../core/ui/components/OptionSheet';
import StartButton from '../../../core/ui/components/StartButton';
import { ChordIcon, MelodyIcon, NoteIcon } from '../../../core/ui/components/icons';
import { SetupChip, SetupDetails, setupSection, SetupStart } from '../../../core/ui/components/SetupDetails';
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

type Sheet = 'exercise' | 'melody' | 'chord' | 'level' | 'custom';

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
 * The setup of the Degrees exercises, inside the column of `HomeScreen`, built like Training's `Start`: the Listen / Sing
 * switch (it never starts the microphone, Start does), one sentence on what the chosen exercise asks, the chips that open
 * the sheets, in Sing the voices (`SingSetup`), then Start. It keeps no state besides the open sheet: the choices live in
 * the functional store.
 *
 * - "Exercise" (Listen only: Sing has neither melodies nor chords) opens the three kinds, each with a short example:
 *   single note, melody, chords. Choosing melody or chords applies its first level and opens that kind's own sheet, as
 *   "Custom" does among the levels: the melody levels hint their notes ("3 notes · Leaps"), the chord levels their chords as
 *   Roman numerals ("I IV V · Inversions"; screen readers hear the roots, "1, 4, 5").
 * - The level chip shows how many degrees it asks; its sheet hints them as numbers (`degreesHint`), plus one word for a
 *   minor or wide-register level. A chord level gives the chords and the mode on its own, so with chords it is hidden.
 * - "Custom" closes the level list (#139, decision D33): choosing it, also when it already is the level, makes the custom
 *   set the level asked and opens `CustomDegreesSheet`; a numbered level switches it off but keeps the degrees.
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
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // Closes only the given sheet: picking "Custom", "Melody" or "Chords" opens the next sheet as it closes.
  const closeSheet = (which: Sheet) => setSheet((s) => (s === which ? null : s));
  const melodyName = (m: MelodyLevel) => t('functional.melody.n', { n: m });
  const chordName = (c: ChordLevel) => t('functional.chords.n', { n: c });
  const chords = practice === 'choose' && chord !== null;
  const kind = chord !== null ? 'chord' : melody !== null ? 'melody' : 'single';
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
  const degreeCount = customActive ? customDegrees.length : FUNCTIONAL_LEVELS[playableLevel(level)].degrees.length;
  const levelOption = (value: string, label: string, spec: FunctionalLevelSpec) => ({
    value,
    label,
    hint: levelHint(spec, degreesHint(spec.degrees)),
    ...(hasAltered(spec.degrees) && { hintSpoken: spokenHint(spec) }),
  });
  return (
    <section aria-labelledby="degrees-title" className={setupSection}>
      <h2 id="degrees-title" className="sr-only">
        {t('functional.title')}
      </h2>

      <PracticeToggle value={practice} onChange={onPracticeChange} />

      <SetupDetails goal={t(`functional.goal.${practice === 'sing' ? 'sing' : kind === 'single' ? 'choose' : kind}`)}>
        <div role="group" className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          {practice === 'choose' && (
            <SetupChip label={t('functional.exercise')} onClick={() => setSheet('exercise')}>
              {chord !== null ? chordName(chord) : melody !== null ? melodyName(melody) : t('functional.kind.single')}
            </SetupChip>
          )}
          {!chords && (
            <SetupChip summary={t.plural('functional.custom.count', degreeCount)} onClick={() => setSheet('level')}>
              {customActive ? t('level.custom') : levelName(level)}
            </SetupChip>
          )}
        </div>
        {practice === 'sing' && <SingSetup voices={voices} onChange={onVoicesChange} />}
      </SetupDetails>

      <SetupStart>
        <StartButton onStart={onStart} />
      </SetupStart>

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
        open={sheet === 'exercise'}
        title={t('functional.exercise')}
        value={kind}
        options={[
          { value: 'single', label: t('functional.kind.single'), hint: '5', icon: <NoteIcon /> },
          { value: 'melody', label: t('functional.kind.melody'), hint: '5 4 3', icon: <MelodyIcon /> },
          { value: 'chord', label: t('functional.kind.chord'), hint: 'I IV V', hintSpoken: '1, 4, 5', icon: <ChordIcon /> },
        ]}
        onSelect={(v) => {
          if (v === 'single') onMelodyChange(null);
          else if (v === 'melody') {
            if (kind !== 'melody') onMelodyChange(MELODY_LEVEL_IDS[0]);
            setSheet('melody');
          } else {
            if (kind !== 'chord') onChordChange(CHORD_LEVEL_IDS[0]);
            setSheet('chord');
          }
        }}
        onClose={() => closeSheet('exercise')}
      />
      <OptionSheet
        open={sheet === 'melody'}
        title={t('functional.kind.melody')}
        value={String(melody)}
        options={MELODY_LEVEL_IDS.map((m) => ({ value: String(m), label: melodyName(m), hint: melodyHint(m) }))}
        onSelect={(v) => {
          const next = Number(v);
          if (isMelodyLevel(next)) onMelodyChange(next);
        }}
        onClose={() => closeSheet('melody')}
      />
      <OptionSheet
        open={sheet === 'chord'}
        title={t('functional.kind.chord')}
        value={String(chord)}
        options={CHORD_LEVEL_IDS.map((c) => ({
          value: String(c),
          label: chordName(c),
          hint: chordHint(c, chordLevelHint(c)),
          hintSpoken: chordHint(c, CHORD_LEVELS[c].roots.map(spokenDegree).join(', ')),
        }))}
        onSelect={(v) => {
          const next = Number(v);
          if (isChordLevel(next)) onChordChange(next);
        }}
        onClose={() => closeSheet('chord')}
      />
    </section>
  );
}
