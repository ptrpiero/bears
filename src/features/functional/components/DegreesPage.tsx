import { useState, type Ref } from 'react';
import { useI18n } from '../../../core/i18n';
import type { Practice, Settings } from '../../../core/settings/logic/settings';
import { ChordIcon, MelodyIcon, NoteIcon } from '../../../core/ui/components/viewIcons';
import OptionList from '../../../core/ui/components/OptionList';
import { MicSupport, PracticeToggle, VoiceChip } from '../../../core/ui/components/PracticeChoice';
import { SetupChip, SetupDetails } from '../../../core/ui/components/SetupDetails';
import SetupSheet from '../../../core/ui/components/SetupSheet';
import StartButton from '../../../core/ui/components/StartButton';
import CustomDegrees from './CustomDegrees';
import { useDegreeSymbol, useSpokenDegree } from '../../../core/music/components/useDegreeName';
import type { CustomSet, FunctionalData } from '../logic/data';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { hasAltered } from '../logic/degrees';
import { nextLevelProgress } from '../logic/mastery';
import { singNextLevelProgress } from '../logic/sing';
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
  /** Says how close the next level is. */
  data: FunctionalData;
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
  buttonRef?: Ref<HTMLButtonElement>;
}

/**
 * The Start screen of the In key exercises, built like the intervals' `Start`: Start, Listen / Sing, one chip that sums the
 * setup up ("Single note · Major · Level 2") and opens it, the voice in Sing and the progress line. It keeps no state
 * besides the open sheet: the choices live in the functional store.
 *
 * The setup sheet, in the order the choices narrow:
 * - the kind (Listen only: Sing has neither melodies nor chords), each with a short example; melody and chords start from
 *   their first level and show their own list: the melody levels hint their notes ("3 notes · Leaps"), the chord levels
 *   their chords as Roman numerals ("I IV V · Inversions"; screen readers hear the roots, "1, 4, 5");
 * - the level, whose hints are the degrees as numbers (`degreesHint`), plus one word for a minor or wide-register level.
 *   A chord level gives the chords and the mode on its own, so with chords this list is hidden;
 * - "Custom" closes the level list (#139, decision D33): choosing it makes the custom set the level asked and shows its
 *   degrees; a numbered level switches it off but keeps the degrees.
 */
export default function DegreesPage({
  data,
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
  buttonRef,
}: DegreesPageProps) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  const symbol = useDegreeSymbol();
  const [setupOpen, setSetupOpen] = useState(false);
  const melodyName = (m: MelodyLevel) => t('functional.melody.n', { n: m });
  const chordName = (c: ChordLevel) => t('functional.chords.n', { n: c });
  const sing = practice === 'sing';
  // Sing asks single notes only: a melody or chord level chosen in Listen waits there.
  const kind = sing ? 'single' : chord !== null ? 'chord' : melody !== null ? 'melody' : 'single';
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
    hint: levelHint(spec, degreesHint(spec.degrees, symbol)),
    ...(hasAltered(spec.degrees) && { hintSpoken: spokenHint(spec) }),
  });
  const { mode } = kind === 'chord' && chord !== null ? CHORD_LEVELS[chord] : customActive ? customLevel : FUNCTIONAL_LEVELS[playableLevel(level)];
  const kindName = kind === 'chord' && chord !== null ? chordName(chord) : kind === 'melody' && melody !== null ? melodyName(melody) : t('functional.kind.single');
  const summary = [t(`functional.mode.${mode}`), ...(kind === 'chord' ? [] : [customActive ? t('level.custom') : levelName(level)])].join(' · ');
  // Melodies and chords make no level offer: there is no next level to be near to.
  const progress = customActive || kind !== 'single' ? null : sing ? singNextLevelProgress(data.sung?.recent ?? [], level) : nextLevelProgress(data.recent, level);
  return (
    <section aria-labelledby="degrees-title" className="contents">
      <h2 id="degrees-title" className="sr-only">
        {t('functional.title')}
      </h2>

      <StartButton onStart={onStart} buttonRef={buttonRef} />

      <SetupDetails
        practice={<PracticeToggle value={practice} onChange={onPracticeChange} />}
        title={summary}
        chip={(
          <SetupChip label={t('functional.exercise')} onClick={() => setSetupOpen(true)}>
            {kindName}
            {/* On large screens the title beside it says the rest. */}
            <span className="lg:sr-only"> · {summary}</span>
          </SetupChip>
        )}
        extra={sing && <VoiceChip voices={voices} onChange={onVoicesChange} />}
        progress={progress}
      >
        {sing && <MicSupport />}
      </SetupDetails>

      <SetupSheet open={setupOpen} onClose={() => setSetupOpen(false)}>
        {!sing && (
          <OptionList
            title={t('functional.kind')}
            value={kind}
            options={[
              { value: 'single', label: t('functional.kind.single'), hint: symbol('5'), hintSpoken: '5', icon: <NoteIcon /> },
              { value: 'melody', label: t('functional.kind.melody'), hint: (['5', '4', '3'] as const).map(symbol).join(' '), hintSpoken: '5, 4, 3', icon: <MelodyIcon /> },
              { value: 'chord', label: t('functional.kind.chord'), hint: 'I IV V', hintSpoken: '1, 4, 5', icon: <ChordIcon /> },
            ]}
            onSelect={(v) => {
              if (v === 'single') onMelodyChange(null);
              else if (v === 'melody') onMelodyChange(MELODY_LEVEL_IDS[0]);
              else onChordChange(CHORD_LEVEL_IDS[0]);
            }}
          />
        )}
        {kind === 'melody' && (
          <OptionList
            title={t('functional.kind.melody')}
            value={String(melody)}
            options={MELODY_LEVEL_IDS.map((m) => ({ value: String(m), label: melodyName(m), hint: melodyHint(m) }))}
            onSelect={(v) => {
              const next = Number(v);
              if (isMelodyLevel(next)) onMelodyChange(next);
            }}
          />
        )}
        {kind === 'chord' ? (
          <OptionList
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
          />
        ) : (
          <OptionList
            title={t('start.level')}
            value={customActive ? 'custom' : String(level)}
            options={[
              ...FUNCTIONAL_LEVEL_IDS.map((l) => levelOption(String(l), levelName(l), FUNCTIONAL_LEVELS[l])),
              levelOption('custom', t('level.custom'), customLevel),
            ]}
            onSelect={(v) => {
              const next = Number(v);
              if (v === 'custom') onCustomChange(customDegrees);
              else if (isFunctionalLevel(next)) onLevelChange(next);
            }}
          />
        )}
        {kind !== 'chord' && customActive && <CustomDegrees selected={customDegrees} onChange={onCustomChange} />}
      </SetupSheet>
    </section>
  );
}
