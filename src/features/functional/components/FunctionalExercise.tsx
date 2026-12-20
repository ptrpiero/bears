import { useEffect, useRef, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { ArrowRightIcon, CadenceIcon, CheckIcon, ChordIcon, CrossIcon, MelodyIcon, NoteIcon, PlayIcon } from '../../../core/ui/components/icons';
import SessionBar from '../../../core/ui/components/SessionBar';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import Waveform from '../../../core/ui/components/Waveform';
import { useI18n } from '../../../core/i18n';
import { isAnswered, type FunctionalRound } from '../app/round';
import type { FunctionalSessionTotals } from '../app/useFunctionalTraining';
import { chordPath, chordSymbol, romanNumeral } from '../logic/chords';
import { degreeSymbol, type DegreeId } from '../logic/degrees';
import type { FunctionalSuggestion } from '../logic/mastery';
import { isCorrect, melodyResults } from '../logic/evaluate';
import { FUNCTIONAL_LEVELS, isFunctionalLevel } from '../logic/levels';
import type { FunctionalQuestion } from '../logic/question';
import { resolutionDegrees, resolutionLabel, resolutionSpoken } from '../logic/resolution';
import { degreeForDigit } from '../logic/shortcuts';
import type { Sounding, TimelinePart } from '../logic/timeline';
import DegreeRow from './DegreeRow';
import MelodyStrip from './MelodyStrip';
import { Spoken } from './Spoken';
import { useChordName, useSpokenDegree } from './useDegreeName';

interface FunctionalExerciseProps {
  round: FunctionalRound;
  level: number;
  /** Whether the degrees are the custom set (#139): the badge then reads "Custom" instead of the level. */
  custom: boolean;
  /** The melody level of a melody round (its badge), or null. */
  melodyLevel: number | null;
  /** The chord level of a chord round (its badge), or null. */
  chordLevel: number | null;
  /** The level's degrees (the keys of the row). */
  degrees: readonly DegreeId[];
  totals: FunctionalSessionTotals;
  /** The part sounding now: its button shows the playing state. */
  playing: TimelinePart | null;
  /** What is sounding now: the degree of a resolution step lights its key. */
  sounding: Sounding | null;
  audioError: boolean;
  /** The level change on offer, shown under the session bar. */
  suggestion: FunctionalSuggestion | null;
  onCadence: () => void;
  onNote: () => void;
  onResolution: () => void;
  /** A key tapped after the answer: plays that degree and its path, records nothing. */
  onCompare: (degree: DegreeId) => void;
  onAnswer: (degree: DegreeId) => void;
  /** Takes back the last degree of the melody strip. */
  onUndo: () => void;
  /** Whether a melody waits for Check (the setting) instead of its last note. */
  melodyCheck: boolean;
  onCheck: () => void;
  /** Plays the step of the melody around its note `index`. */
  onStep: (index: number) => void;
  /** One of the first rounds: a line of help before and after the answer. */
  intro: boolean;
  onNext: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
  onHome: () => void;
}

/** A play button of the question card: a disc with an icon (or the waveform while its part sounds) and a fixed label. */
export function PlayButton({
  label,
  icon,
  playing,
  large,
  onClick,
  buttonRef,
  disabled = false,
}: {
  label: string;
  icon: ReactNode;
  playing: boolean;
  large: boolean;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  /** The sing exercise disables it while recording. */
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={playing ? t('exercise.playing', { label }) : label}
      className="group flex shrink-0 flex-col items-center gap-1 rounded-3xl p-1 disabled:opacity-40 lg:gap-2"
    >
      <span
        className={`grid place-items-center rounded-full border-2 transition group-active:scale-95 ${
          large ? 'size-20 text-3xl lg:size-28 lg:text-4xl short-landscape:max-[36rem]:size-17' : 'size-15 text-2xl lg:size-22 lg:text-3xl'
        } ${
          playing
            ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
            : 'border-accent/50 bg-accent-soft text-accent-text group-hover:bg-accent/20'
        }`}
      >
        {playing ? <span className={large ? undefined : 'scale-75'}><Waveform /></span> : icon}
      </span>
      <span className="text-center text-sm font-semibold text-accent-text lg:text-base short-landscape:max-[36rem]:max-w-20 short-landscape:max-[36rem]:text-xs short-landscape:max-[36rem]:leading-tight">{label}</span>
    </button>
  );
}


/**
 * The resolution replay at the feedback card's right edge, rendered once the round is answered (the path is looked up
 * only then): a play icon above the path's ends ("4→1"), named with every degree ("Resolution 4, 3, 2, 1"). While the
 * resolution sounds it shows the playing state as the Cadence and Note buttons do (brand fill, waveform, "(playing)").
 * 44 px tall, so the answered card is as tall as the placeholder before it.
 */
export function ResolutionButton({ question, playing, onClick }: { question: FunctionalQuestion; playing: boolean; onClick: () => void }) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  const path = resolutionDegrees(question.mode, question.degree);
  return (
    <ReplayButton label={t('functional.resolution', { path: resolutionSpoken(path, spokenDegree) })} visible={resolutionLabel(path)} playing={playing} onClick={onClick} />
  );
}

/** The chord replay at the feedback card's right edge (#143): the resolution button's shape, showing the progression's ends ("ii→I"), named with every chord ("Resolution chord 2, minor, chord 5, major, chord 1, major"). */
function ChordResolutionButton({ question, playing, onClick }: { question: FunctionalQuestion; playing: boolean; onClick: () => void }) {
  const { t } = useI18n();
  const chordName = useChordName();
  const path = chordPath(question.mode, question.degree);
  return (
    <ReplayButton
      label={t('functional.resolution', { path: resolutionSpoken(path, (root) => chordName.spoken(question.mode, root)) })}
      visible={resolutionLabel(path, (root) => romanNumeral(question.mode, root))}
      playing={playing}
      onClick={onClick}
    />
  );
}

/** The melody replay at the feedback card's right edge (#142): the resolution button's shape, showing the melody's degrees ("5 4 3"), named "Melody 5, 4, 3". */
function MelodyReplayButton({ degrees, playing, onClick }: { degrees: readonly DegreeId[]; playing: boolean; onClick: () => void }) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  return (
    <ReplayButton
      label={t('functional.melody.replay', { degrees: degrees.map(spokenDegree).join(', ') })}
      visible={degrees.map(degreeSymbol).join(' ')}
      playing={playing}
      onClick={onClick}
    />
  );
}

/** A small replay button of the feedback card: a play icon (the waveform while it sounds) above a short visible text, named by `label`. */
function ReplayButton({ label, visible, playing, onClick }: { label: string; visible: string; playing: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? t('exercise.playing', { label }) : label}
      className={`flex min-h-11 min-w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 text-xs font-bold transition-colors ${
        playing ? 'border-transparent bg-brand text-accent-ink' : 'border-line text-accent-text hover:bg-accent-soft'
      }`}
    >
      {playing ? (
        // The waveform at the play icon's size (it is sized for the big play buttons).
        <span className="flex h-4 items-center [&>span]:h-4 [&>span]:gap-0.5">
          <Waveform />
        </span>
      ) : (
        <PlayIcon className="text-base" />
      )}
      {visible}
    </button>
  );
}

/**
 * The Degrees exercise (designer §6, phase 1): `SessionBar`, the question card (level badge, with the mode word in minor, question, the Cadence
 * and Note buttons with fixed labels, the audio error alert), the `DegreeRow`, then the feedback live region and
 * Skip / Next. State and handlers come from `useFunctionalTraining` through `App`.
 *
 * - The level suggestion (`SuggestionBanner`, `secondary`) sits under the session bar once the round is answered.
 * - Focus: Note on every new round (with autoPlay on or off, designer §10.2), Next after the answer and after "Stay here".
 * - Feedback (decision D9): "Correct! It was 7" / "Not quite. It was 3" + "You chose 4", no note or key name, inside a
 *   polite atomic live region (announced once; "It was 3." and "You chose 4." are full sentences in
 *   every dictionary, so a screen reader reads them apart); `success` / `danger` only for the outcome.
 * - Compare (decision D8): after the answer the keys stay enabled and play the degree tapped and its path (the group is
 *   named "Listen to the degrees"); nothing is scored. Focus still goes to Next at the answer.
 * - Resolution (decision D10): at the card's right edge, outside the live region (so the announcement stays the
 *   feedback alone), a small replay button whose visible label is the path by its ends ("▶ 4→1") and whose name lists
 *   every degree ("Resolution 4, 3, 2, 1"), with the playing state while it sounds. While the path sounds,
 *   `DegreeRow` lights the key of each step. The feedback area keeps one height before and after the answer, so Next
 *   lands where Skip was.
 * - Melodies (#142, decision D23): the badge names the melody level first ("Melody 2 · Level 3"), the question reads
 *   "Which degrees did you hear?", the Note button becomes "Melody" (its notes in order), and `MelodyStrip` sits under
 *   the card (right above the keys on phones, beside them in short landscape, where the card's text is then `sr-only`):
 *   the keys fill it, Undo takes the last entry back, the last entry answers. The feedback reads "Correct! It was 5 4 3"
 *   or "Not quite. 2 of 3 right. It was 5 4 3" (screen readers: "5, 4, 3"), the strip marks each slot, the keys carry no
 *   outcome, and the card's replay button plays the melody again with its keys lit ("▶ 5 4 3", named "Melody 5, 4, 3").
 * - Chords (#143, decisions D29, D31): the badge names the chord level ("Chords 2", "Minor · Chords 5"), the question reads
 *   "Which chord did you hear?", the Note button becomes "Chord", the keys are Roman numerals (`DegreeRow`'s `chordMode`).
 *   The feedback reads "Correct! It was V." / "Not quite. It was ii." + "You chose IV." (an inverted chord: "It was V6.";
 *   screen readers: "chord 5, major, first inversion"), and the card's replay button plays the chord's continuation with
 *   its keys lit ("▶ ii→I", named with every chord).
 * - Digit shortcuts (#139, decision D32): `1`–`7` pressed while the focus is inside the exercise answer (or, once answered,
 *   compare) like a tap on that key (`degreeForDigit`; chord and melody rounds too); not with Ctrl, Meta or Alt, a held key,
 *   a field or a dialog. No visible hint, no change to the names or the tab order.
 * - Layout: one column on phones (no sticky bar: the bottom area follows the row, so nothing covers the keys);
 *   two columns on wide screens; in short landscape a `5fr | 7fr` grid that fits the screen (designer §9): the card
 *   on the left, on the right the degree row stretching to the free height, the feedback and Skip / Next. With the
 *   suggestion banner the right column is 20.75 to 21 rem (seven 44 px keys and 4 px gaps), the card and banner take
 *   the rest and still fit at 667×375. Both grids use `minmax(0, …)` for the left column and a 20.75 rem minimum for the
 *   keys, so nothing widens the document. At 568×320 (screens up to 36 rem wide) the question text is `sr-only`; with the
 *   offer the left column still outgrows that height and the page scrolls (Next stays reachable).
 */
export default function FunctionalExercise({
  round,
  level,
  custom,
  melodyLevel,
  chordLevel,
  degrees,
  totals,
  playing,
  sounding,
  audioError,
  suggestion,
  onCadence,
  onNote,
  onResolution,
  onCompare,
  onAnswer,
  onUndo,
  melodyCheck,
  onCheck,
  onStep,
  intro,
  onNext,
  onAcceptSuggestion,
  onDismissSuggestion,
  onHome,
}: FunctionalExerciseProps) {
  const { t } = useI18n();
  const { question, answer, entries } = round;
  const noteRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const offer = suggestion !== null;
  const answered = isAnswered(round);
  const melody = question.kind === 'melody' ? question.melody.map((note) => note.degree) : null;
  const results = question.kind === 'melody' && answered ? melodyResults(question, entries) : null;
  const right = results?.filter(Boolean).length ?? 0;
  const correct = results ? right === results.length : answer !== null && isCorrect(question, answer);
  const chord = question.kind === 'chord' ? question : null;
  const noteLabel = t(melody ? 'functional.melody' : chord ? 'functional.chord' : 'functional.note');
  const spokenDegree = useSpokenDegree();
  const chordName = useChordName();
  /** How the feedback writes a degree, or the chord on that root: visible text and its spoken form. */
  const said = (degree: DegreeId, inverted = false) =>
    chord
      ? {
          visible: chordSymbol(chord.mode, degree, inverted),
          spoken: inverted
            ? t('functional.chord.inverted', { chord: chordName.spoken(chord.mode, degree) })
            : chordName.spoken(chord.mode, degree),
        }
      : { visible: degreeSymbol(degree), spoken: spokenDegree(degree) };
  const was = said(question.degree, chord?.inverted);
  const chosen = answer === null ? null : said(answer);
  // The first rounds say what the cadence set up: where home is, and that the replay beside goes there.
  const home = said('1');
  const homeward = (way: 'visible' | 'spoken') =>
    question.degree === '1' ? t('functional.home', { home: home[way] }) : t('functional.homeward', { home: home[way], degree: said(question.degree)[way] });
  const hint = melody && !melodyCheck ? 'functional.melody.lastSubmits' : intro ? 'exercise.replayHint' : null;
  const full = melody !== null && entries.length === melody.length;
  // The mode shows once it is minor ("Minor · Level 6"); the major levels read "Level 4" (designer §6.1).
  // An offer (up or down) that changes the mode names it ("ready for minor level 5"), so the switch from major to minor is never silent.
  const offered = isFunctionalLevel(suggestion?.level) ? FUNCTIONAL_LEVELS[suggestion.level] : null;
  const suggestionMessage =
    suggestion === null
      ? ''
      : offered && offered.mode !== question.mode
        ? t(suggestion.kind === 'up' ? 'exercise.levelUpMode' : 'exercise.suggestionMode', { n: suggestion.level, mode: t(`functional.mode.${offered.mode}`) })
        : t(suggestion.kind === 'up' ? 'exercise.levelUp' : 'exercise.suggestion', { n: suggestion.level });
  const levelName = chord && chordLevel !== null ? t('functional.chords.n', { n: chordLevel }) : custom ? t('level.custom') : t('level.n', { n: level });
  const modeBadge = question.mode === 'minor' ? t('functional.levelBadge', { mode: t('functional.mode.minor'), level: levelName }) : levelName;
  // A melody round names its melody level first: "Melody 2 · Level 3".
  const levelBadge = melody && melodyLevel !== null ? t('functional.levelBadge', { mode: t('functional.melody.n', { n: melodyLevel }), level: modeBadge }) : modeBadge;

  useEffect(() => {
    noteRef.current?.focus();
  }, [round.id]);

  // The keys stay enabled to compare after the answer, but the focus moves to "Next".
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  // Digit shortcuts (D32): only while the focus is inside the exercise (WCAG 2.1.4), so this handler sits on the
  // section; a digit does what a tap on that key does. Nothing with a modifier, a held key, a field or a dialog.
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return;
    if ((event.target as HTMLElement).closest('input, textarea, select, dialog, [contenteditable="true"]')) return;
    const degree = degreeForDigit(degrees, event.key);
    if (degree === null) return;
    event.preventDefault();
    if (answered) onCompare(degree);
    else onAnswer(degree);
  }

  return (
    <section
      onKeyDown={onKeyDown}
      aria-labelledby="functional-exercise-title"
      className={`flex flex-1 flex-col gap-4 py-3 lg:grid lg:grid-cols-[5fr_6fr] lg:content-center lg:gap-x-10 lg:py-6 short-landscape:grid short-landscape:gap-x-5 short-landscape:py-2 ${
        offer ? 'short-landscape:grid-rows-[auto_auto_1fr] short-landscape:gap-y-2' : ''
      } short-landscape:grid-cols-[minmax(0,5fr)_minmax(20.75rem,7fr)]`}
    >
      {/* With an offer, in short landscape the left column dissolves into the screen's grid: the banner spans its width
          (text and buttons side by side, so a long text in any language wraps instead of pushing the page down), the
          session bar and the card sit below it on the left, the keys on the right. DOM order is unchanged. */}
      <div className={`flex flex-col gap-4 short-landscape:gap-2 ${offer ? 'short-landscape:contents' : ''}`}>
        <div className={offer ? 'short-landscape:col-start-1 short-landscape:row-start-2' : ''}>
          <SessionBar stats={totals} onHome={onHome} />
        </div>

        {suggestion !== null && (
          <div className="short-landscape:col-span-2 short-landscape:row-start-1">
            <SuggestionBanner
              key={`${suggestion.kind}${suggestion.level}`}
              suggestion={suggestion}
              message={suggestionMessage}
              beside
              onAccept={onAcceptSuggestion}
              onDismiss={() => {
                onDismissSuggestion();
                // The banner unmounts with the focused button: keep the focus in the exercise.
                nextRef.current?.focus();
              }}
            />
          </div>
        )}

        <div className={`flex flex-col gap-4 rounded-3xl border border-line bg-surface px-5 py-4 lg:gap-6 lg:py-8 short-landscape:flex-1 short-landscape:justify-between short-landscape:gap-2 ${melody ? 'short-landscape:py-2' : 'short-landscape:py-3'} ${offer ? 'short-landscape:col-start-1 short-landscape:row-start-3' : ''}`}>
          <div className={`flex flex-col items-start gap-2 ${suggestion !== null || melody ? 'short-landscape:sr-only' : 'short-landscape:max-[36rem]:sr-only'}`}>
            <p className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm">{levelBadge}</p>
            <h2 id="functional-exercise-title" className="font-display text-xl leading-tight font-bold text-balance lg:text-3xl">
              {t(melody ? 'functional.melody.question' : chord ? 'functional.chord.question' : 'functional.question')}
            </h2>
          </div>

          <div className="flex items-end justify-center gap-6 short-landscape:max-[36rem]:gap-1">
            <PlayButton
              label={t('functional.cadence')}
              icon={<CadenceIcon />}
              playing={playing === 'cadence'}
              large={false}
              onClick={onCadence}
            />
            <PlayButton
              buttonRef={noteRef}
              label={noteLabel}
              icon={melody ? <MelodyIcon /> : chord ? <ChordIcon /> : <NoteIcon />}
              playing={playing === 'note'}
              large
              onClick={onNote}
            />
          </div>

          {audioError && (
            <p role="alert" className="text-sm text-danger">
              {t('exercise.audioError', { label: noteLabel })}
            </p>
          )}
        </div>

        {/* Under the card, so it sits right above the keys on phones and fits beside them in short landscape. */}
        {melody && <MelodyStrip key={round.id} targets={melody} entries={entries} results={results} onUndo={onUndo} onStep={onStep} />}
      </div>

      <div className={`flex flex-1 flex-col gap-4 short-landscape:gap-2 ${offer ? 'short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-2' : ''}`}>
        <DegreeRow
          degrees={degrees}
          correct={melody ? null : question.degree}
          answer={answer}
          answered={answered}
          sounding={sounding?.degree ?? null}
          onAnswer={onAnswer}
          onCompare={onCompare}
          chordMode={chord?.mode ?? null}
          className="short-landscape:flex-1"
        />

        <div className="mt-auto flex flex-col gap-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:gap-2 short-landscape:pb-[max(env(safe-area-inset-bottom),0.25rem)] lg:mt-2 lg:pb-0">
          {/* The same height before and after the answer (the card fits the 44 px button), so Next does not move. */}
          <div
            className={`${intro && !melody ? 'min-h-24' : 'min-h-18'} short-landscape:min-h-16 ${
              answered
                ? `flex animate-rise items-center gap-3 rounded-2xl border bg-surface p-3 text-ink motion-reduce:animate-none short-landscape:py-2 ${
                    correct ? 'border-success/50' : 'border-danger/50'
                  }`
                : 'grid'
            }`}
          >
            {!answered && hint && <p className="col-start-1 row-start-1 self-center text-center text-sm text-muted">{t(hint)}</p>}
            <div aria-live="polite" aria-atomic="true" className="min-w-0 flex-1">
              {answered && (
                <div className="flex items-center gap-3">
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-xl ${correct ? 'text-success' : 'text-danger'}`}
                  >
                    {correct ? <CheckIcon /> : <CrossIcon />}
                  </span>
                  <p className="leading-snug">
                    <span className="font-bold">{correct ? t('exercise.correct') : t('exercise.wrong')}</span>{' '}
                    {melody ? (
                      <>
                        {!correct && <>{t.plural('functional.melody.right', right, { n: right, total: melody.length })} </>}
                        <Spoken
                          visible={t('functional.was', { degree: melody.map(degreeSymbol).join(' ') })}
                          spoken={t('functional.was', { degree: melody.map(spokenDegree).join(', ') })}
                        />
                      </>
                    ) : (
                      <Spoken visible={t('functional.was', { degree: was.visible })} spoken={t('functional.was', { degree: was.spoken })} />
                    )}
                    {!correct && chosen !== null && (
                      <>
                        {' '}
                        <span className="block text-sm text-muted">
                          <Spoken visible={t('functional.chosen', { degree: chosen.visible })} spoken={t('functional.chosen', { degree: chosen.spoken })} />
                        </span>
                      </>
                    )}
                    {intro && !melody && (
                      <>
                        {' '}
                        <span className="block text-sm text-muted short-landscape:sr-only">
                          <Spoken visible={homeward('visible')} spoken={homeward('spoken')} />
                        </span>
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
            {answered &&
              (melody ? (
                <MelodyReplayButton degrees={melody} playing={playing === 'melody'} onClick={onResolution} />
              ) : chord ? (
                <ChordResolutionButton question={question} playing={playing === 'resolution'} onClick={onResolution} />
              ) : (
                <ResolutionButton question={question} playing={playing === 'resolution'} onClick={onResolution} />
              ))}
          </div>

          {answered ? (
            <button
              ref={nextRef}
              type="button"
              onClick={onNext}
              className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98] short-landscape:min-h-13"
            >
              {t('exercise.next')} <ArrowRightIcon />
            </button>
          ) : full ? (
            <button
              type="button"
              onClick={onCheck}
              className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98] short-landscape:min-h-13"
            >
              {t('functional.melody.check')} <CheckIcon />
            </button>
          ) : (
            <button
              type="button"
              onClick={onNext}
              className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 font-semibold text-muted transition-colors hover:border-accent hover:text-ink short-landscape:min-h-13"
            >
              {t('exercise.skip')} <ArrowRightIcon />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
