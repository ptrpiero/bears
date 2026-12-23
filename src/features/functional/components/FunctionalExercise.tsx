import { useEffect, useRef, type KeyboardEvent } from 'react';
import { CheckIcon, CompareIcon, PlayIcon, ReplayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import ActionButton from '../../../core/ui/components/ActionButton';
import ExerciseColumns, { actionBarClass } from '../../../core/ui/components/ExerciseColumns';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { firstClick } from '../../../core/ui/components/firstClick';
import HelpToggle from '../../../core/ui/components/HelpToggle';
import NextButton from '../../../core/ui/components/NextButton';
import OutcomeCard from '../../../core/ui/components/OutcomeCard';
import PlayStage from '../../../core/ui/components/PlayStage';
import { chipClass, mainButtonClass, questionClass } from '../../../core/ui/components/styles';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import { useI18n } from '../../../core/i18n';
import type { Palette } from '../../../core/theme/logic/palettes';
import { isAnswered, type FunctionalRound } from '../app/round';
import type { FunctionalSessionTotals } from '../app/useFunctionalTraining';
import { chordSymbol } from '../logic/chords';
import type { DegreeId } from '../logic/degrees';
import type { FunctionalSuggestion } from '../logic/mastery';
import { isCorrect, melodyResults } from '../logic/evaluate';
import { FUNCTIONAL_LEVELS, isFunctionalLevel } from '../logic/levels';
import { degreeFunction } from '../logic/notation';
import { degreeForDigit } from '../logic/shortcuts';
import type { Sounding, TimelinePart } from '../logic/timeline';
import DegreeRow from './DegreeRow';
import { KeyChip } from './KeyChip';
import MelodyStrip from './MelodyStrip';
import { ResolutionButton } from './ResolutionButton';
import { Spoken } from './Spoken';
import { useChordName, useDegreeSymbol, useSpokenDegree } from './useDegreeName';

interface FunctionalExerciseProps {
  round: FunctionalRound;
  palette: Palette;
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
  /** The level change on offer, shown under the top row. */
  suggestion: FunctionalSuggestion | null;
  onCadence: () => void;
  onNote: () => void;
  /** Plays the question from the start: the key, then the note. */
  onReplay: () => void;
  onResolution: () => void;
  /** A key tapped after the answer: plays that degree and its path, records nothing. */
  onCompare: (degree: DegreeId) => void;
  /** After a miss on a single note: the degree chosen, then the right one. */
  onComparePair: () => void;
  /** After a miss on a single note: another go at the two degrees, not scored. */
  onRetry: () => void;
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

/**
 * Sizes that follow the height of the screen, so that the question fits without scrolling: the halo of the play button and
 * the steps of the staircase, before the answer (`ask`, `melody`) and after it (`told`). Below 348 px the keys are rows.
 */
const STAGE = {
  ask: '[--play:clamp(6.5rem,(100dvh-14rem)/2.87,13.5rem)] max-[21.75rem]:[--play:clamp(5rem,100dvh-31rem,12rem)] short-landscape:[--play:clamp(5rem,100dvh-15rem,9.375rem)] lg:[--play:clamp(9rem,100dvh-33.5rem,15rem)]',
  melody: '[--play:clamp(5.5rem,(100dvh-16rem)/3.34,11rem)] max-[21.75rem]:[--play:clamp(4.25rem,100dvh-36rem,10rem)] short-landscape:[--play:clamp(4rem,100dvh-19rem,7.5rem)] lg:[--play:clamp(7rem,100dvh-36.5rem,12rem)]',
} as const;
const STAIRS = {
  ask: '[--low:clamp(5rem,(100dvh-16rem)/4.6,8rem)] [--step:clamp(0.75rem,(100dvh-20rem)/20.2,1.625rem)] short-landscape:[--low:clamp(4rem,(100dvh-8rem)/2.52,6.5rem)] short-landscape:[--step:clamp(0.75rem,(100dvh-8rem)/10.9,1.5rem)] lg:[--low:clamp(7rem,100dvh-35rem,11.25rem)] lg:[--step:clamp(1.25rem,(100dvh-19rem)/14,2.125rem)]',
  melody: '[--low:clamp(4.25rem,(100dvh-16rem)/6.1,6rem)] [--step:clamp(0.625rem,(100dvh-20rem)/23.8,1.375rem)] short-landscape:[--low:clamp(4rem,(100dvh-8rem)/2.52,6.5rem)] short-landscape:[--step:clamp(0.75rem,(100dvh-8rem)/10.9,1.5rem)] lg:[--low:clamp(7rem,100dvh-35rem,11.25rem)] lg:[--step:clamp(1.25rem,(100dvh-19rem)/14,2.125rem)]',
  told: '[--low:clamp(4rem,(100dvh-20rem)/5.46,6rem)] [--step:clamp(0.625rem,(100dvh-22rem)/20.5,1.5rem)] short-landscape:[--low:clamp(3.5rem,(100dvh-9rem)/3,5rem)] short-landscape:[--step:clamp(0.625rem,(100dvh-9rem)/12.8,1.2rem)] lg:[--low:9rem] lg:[--step:2rem]',
} as const;

/**
 * The In key exercise (designer §6; layout of issue #293): `ExerciseTopRow`, then the question or, once answered, its
 * outcome, over the staircase of keys (`DegreeRow`). State and handlers come from `useFunctionalTraining` through `App`.
 *
 * - Question: the heading, a chip that names the key and plays its cadence, Replay (cadence and note), a "?" that says
 *   where home is, and the big button that plays the note. The level badge is drawn on large screens only.
 * - Outcome (decision D9): "Correct!" / "Almost!" with "It was 3. You chose 4." in the live region of `OutcomeCard`,
 *   announced once. In Italian the degree comes with its function ("Era il V, la dominante."). A legend and the words
 *   under the two keys repeat it without relying on colour.
 * - After the answer the keys compare (decision D8) and "Hear 5 return home" plays the resolution (decision D10), its steps
 *   ringed on the keys. After a miss on a single note, Compare plays the degree chosen and then the right one and Try again
 *   asks one of the two in the same key; neither is scored.
 * - Melodies (#142, decision D23): the keys fill `MelodyStrip`, the last one submits (or Check, by the setting). After the
 *   answer the strip lines the answer up with the target, a missed step replays alone and "Hear the melody" plays it all
 *   with its keys ringed. Chords (#143): the keys are Roman numerals and the outcome names the chord.
 * - The level suggestion (`SuggestionBanner`) sits under the top row once the round is answered.
 * - Focus: the big button on every new round, Next after the answer and after "Stay here".
 * - Digit shortcuts (#139, decision D32): `1`–`7` pressed while the focus is inside the exercise answer (or, once answered,
 *   compare) like a tap on that key (`degreeForDigit`); not with Ctrl, Meta or Alt, a held key, a field or a dialog.
 * - Layout: `ExerciseColumns`, the keys at the bottom of a phone under the thumb or in the right column. `STAGE` and
 *   `STAIRS` fit it to the height.
 */
export default function FunctionalExercise({
  round,
  palette,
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
  onReplay,
  onResolution,
  onCompare,
  onComparePair,
  onRetry,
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
  const { t, language } = useI18n();
  const { question, answer, entries } = round;
  const noteRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = isAnswered(round);
  const melody = question.kind === 'melody' ? question.melody.map((note) => note.degree) : null;
  const results = question.kind === 'melody' && answered ? melodyResults(question, entries) : null;
  const right = results?.filter(Boolean).length ?? 0;
  const correct = results ? right === results.length : answer !== null && isCorrect(question, answer);
  const chord = question.kind === 'chord' ? question : null;
  const noteLabel = t(melody ? 'functional.melody' : chord ? 'functional.chord' : 'functional.note');
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  const chordName = useChordName();

  /** A sentence about a degree, or about the chord on that root: as written and as said. */
  const about = (kind: 'was' | 'chosen', degree: DegreeId, inverted = false) => {
    if (chord) {
      const spoken = chordName.spoken(chord.mode, degree);
      return (
        <Spoken
          visible={t(`functional.${kind}`, { degree: chordSymbol(chord.mode, degree, inverted) })}
          spoken={t(`functional.chord.${kind}`, { chord: inverted ? t('functional.chord.inverted', { chord: spoken }) : spoken })}
        />
      );
    }
    const role = kind === 'was' ? degreeFunction(language, question.mode, degree) : null;
    const say = (text: string) => t(`functional.${kind}`, { degree: role ? `${text}, ${role}` : text });
    return <Spoken visible={say(symbol(degree))} spoken={say(spokenDegree(degree))} />;
  };
  // The first rounds say what the cadence set up: where home is, and how the note goes there.
  const homeward = (write: (degree: DegreeId) => string) =>
    question.degree === '1' ? t('functional.home', { home: write('1') }) : t('functional.homeward', { home: write('1'), degree: write(question.degree) });
  const outcome = !answered ? null : {
    right: correct,
    title: t(correct ? 'exercise.correct' : 'exercise.wrong'),
    detail: melody ? (
      <p>
        {correct ? (
          <Spoken visible={t('functional.melody.was', { degrees: melody.map(symbol).join(' ') })} spoken={t('functional.melody.was', { degrees: melody.map(spokenDegree).join(', ') })} />
        ) : (
          <>
            {t.plural('functional.melody.right', right, { n: right, total: melody.length })}
            {/* The strip below shows it. */}
            <span className="sr-only"> {t('functional.melody.was', { degrees: melody.map(spokenDegree).join(', ') })}</span>
          </>
        )}
      </p>
    ) : (
      <>
        <p>
          {about('was', question.degree, chord?.inverted)}
          {!correct && answer !== null && <> {about('chosen', answer)}</>}
        </p>
        {intro && !chord && <p className="text-sm short-landscape:sr-only"> <Spoken visible={homeward(symbol)} spoken={homeward(spokenDegree)} /></p>}
      </>
    ),
  };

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

  const missed = answered && !correct && question.kind === 'degree';
  return (
    <section onKeyDown={onKeyDown} aria-labelledby="functional-exercise-title" className="flex flex-1 flex-col">
      <ExerciseTopRow palette={palette} onHome={onHome} onSkip={onNext} score={totals} unscored={round.retry} />

      {suggestion !== null && (
        <div className="pb-3 short-landscape:pb-1.5">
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

      <ExerciseColumns
        stage={!answered}
        pinned={melody !== null}
        top={
          <>
            {!answered && <p className="rounded-full bg-accent-soft px-3 py-1 text-sm text-muted max-lg:sr-only">{levelBadge}</p>}
            <h2
              id="functional-exercise-title"
              className={answered ? 'sr-only' : questionClass}
            >
              {t(melody ? 'functional.melody.question' : chord ? 'functional.chord.question' : 'functional.question')}
            </h2>
            <OutcomeCard outcome={outcome} />

            {!answered && (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2 short-landscape:max-[36rem]:gap-1">
                  <KeyChip question={question} playing={playing === 'cadence'} onClick={onCadence} />
                  <span className="flex items-center gap-2 short-landscape:max-[36rem]:gap-0">
                    <button type="button" onClick={onReplay} className={chipClass}>
                      <ReplayIcon className="text-lg" /> {t('exercise.replay')}
                    </button>
                    <HelpToggle text={t(melody ? 'functional.goal.melody' : chord ? 'functional.goal.chord' : 'functional.goal.choose')} />
                  </span>
                </div>
                <PlayStage
                  buttonRef={noteRef}
                  label={noteLabel}
                  icon={melody ? <PlayIcon className="ml-[4%]" /> : <SpeakerIcon />}
                  playing={playing === 'note'}
                  onClick={onNote}
                  className={STAGE[melody ? 'melody' : 'ask']}
                />
                {intro && !melody && <p className="text-center text-sm text-muted max-[21.75rem]:hidden short-landscape:hidden">{t('exercise.replayHint')}</p>}
              </>
            )}
            {audioError && (
              <p role="alert" className="text-center text-sm text-danger">
                {t('exercise.audioError', { label: noteLabel })}
              </p>
            )}

            {melody && (
              <div className="flex w-full flex-col gap-1.5">
                <MelodyStrip key={round.id} targets={melody} entries={entries} results={results} onUndo={onUndo} onStep={onStep} />
                {!answered && !melodyCheck && <p className="text-center text-xs text-muted short-landscape:[@media(height<22rem)]:sr-only">{t('functional.melody.lastSubmits')}</p>}
              </div>
            )}
            {answered && melody && (
              <ActionButton icon={<SpeakerIcon />} playing={playing === 'melody'} onClick={onResolution}>
                {t('functional.melody')}
              </ActionButton>
            )}
          </>
        }
        // The keys sit at the bottom, under the thumb; the answered staircase follows its outcome.
        sideClassName={`mt-auto short-landscape:self-end short-landscape:pb-[max(env(safe-area-inset-bottom),0.5rem)] lg:mt-0 ${
          answered
            ? `lg:self-center ${melody ? '' : 'max-lg:mt-0'}`
            : 'pb-[max(env(safe-area-inset-bottom),1.5rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:self-end lg:pb-0'
        }`}
        side={
          // On the narrowest screens the keys need the card's padding to stay 44 px wide.
          <div className={answered && !melody ? 'flex flex-col gap-3 min-[388px]:rounded-card min-[388px]:border min-[388px]:border-line min-[388px]:bg-surface min-[388px]:px-2 min-[388px]:py-4 min-[388px]:shadow-card short-landscape:gap-2 short-landscape:py-2.5 short-landscape:max-[40rem]:border-0 short-landscape:max-[40rem]:bg-transparent short-landscape:max-[40rem]:p-0 short-landscape:max-[40rem]:shadow-none lg:px-6 lg:py-6' : ''}>
            {answered && !melody && (
              <div aria-hidden="true" className={`flex gap-3 px-3 text-xs lg:text-sm ${correct ? 'justify-end' : 'justify-between'}`}>
                {!correct && answer !== null && <Legend className="text-danger-text">{t('functional.chosen', { degree: chord ? chordSymbol(chord.mode, answer) : symbol(answer) })}</Legend>}
                <Legend className="text-accent-text">{t('functional.was', { degree: chord ? chordSymbol(chord.mode, question.degree, chord.inverted) : symbol(question.degree) })}</Legend>
              </div>
            )}
            <DegreeRow
              degrees={degrees}
              correct={melody ? null : question.degree}
              answer={answer}
              answered={answered}
              sounding={sounding?.degree ?? null}
              onAnswer={onAnswer}
              onCompare={onCompare}
              chordMode={chord?.mode ?? null}
              className={STAIRS[melody ? 'melody' : answered ? 'told' : 'ask']}
            />
          </div>
        }
        bottom={
          (answered || (melody && melodyCheck)) && (
            <>
              {answered && !melody && <ResolutionButton question={question} playing={playing === 'resolution'} onClick={onResolution} />}
              {missed && (
                <div className="grid grid-cols-2 gap-3 short-landscape:gap-2">
                  <ActionButton icon={<CompareIcon />} playing={playing === 'pair'} onClick={onComparePair}>{t('sing.compare')}</ActionButton>
                  <ActionButton icon={<ReplayIcon />} onClick={onRetry}>
                    {t('sing.retry')}
                    <span className="sr-only">, {t('exercise.unscored')}</span>
                  </ActionButton>
                </div>
              )}
              <div className={actionBarClass}>
                {answered ? (
                  <NextButton buttonRef={nextRef} onClick={onNext} />
                ) : (
                  <button type="button" onClick={firstClick(onCheck)} disabled={entries.length < (melody?.length ?? 0)} className={`${mainButtonClass} w-full disabled:opacity-40`}>
                    {t('functional.melody.check')} <CheckIcon />
                  </button>
                )}
              </div>
            </>
          )
        }
      />
    </section>
  );
}

/** The words of a key's outcome over the staircase, with a dot of its colour. */
function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="size-2 rounded-full bg-current" />
      {children.replace(/\.$/, '')}
    </span>
  );
}
