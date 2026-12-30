import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playSchedule } from '../../../core/audio/engine';
import { audibleTimbre } from '../../../core/audio/envelope';
import { useI18n } from '../../../core/i18n';
import { useDegreeSymbol } from '../../../core/music/components/useDegreeName';
import { Spoken } from '../../../core/ui/components/Spoken';
import { useExerciseFlow } from '../app/useExerciseFlow';
import { useSoundingNote } from '../app/useSoundingNote';
import { heightOf, patternScale } from '../logic/display';
import { isLastTurn, type Flow } from '../logic/flow';
import { shuffled } from '../logic/mix';
import { byEar, climbed, comparison, follow, guide, inTime, patternLines, patternNotes, patternRoot, patternRules, spanOf, toleranceOf, type Outline, type Pattern, type PatternVerdict } from '../logic/pattern';
import type { ExerciseId } from '../logic/today';
import { degreeNames } from './degreeNames';
import ExerciseEnding from './ExerciseEnding';
import ExerciseFrame, { type ExerciseProps } from './ExerciseFrame';
import HigherOffer from './HigherOffer';
import { octaveWord } from './octaveWord';
import PitchDisplay, { type VoiceDrawing } from './PitchDisplay';
import ResultActions from './ResultActions';
import { useSpokenNotes } from './useSpokenNotes';

export interface PatternExerciseProps<P extends Pattern> extends Omit<ExerciseProps, 'store'> {
  id: Exclude<ExerciseId, 'hold'>;
  /** What the turns sing, one each, mixed; after the last, round again. Read when a run begins. */
  patterns: readonly P[];
  /** The voice at the ending, a path for `ExerciseEnding`. */
  tune: string;
  /** From Start on, in place of the exercise's name: what the turn sings. */
  running?: (pattern: P) => string;
  /** Behind the "?". */
  help: (pattern: P) => string;
}

/** The words for a miss, on the screen beside its arrow; with `At`, which note it was. Only a little off is "low" or "high". */
const MISSES = {
  low: { little: 'low', another: 'up', octave: 'octaveUp' },
  high: { little: 'high', another: 'down', octave: 'octaveDown' },
} as const;

/**
 * An exercise made of patterns of notes: each heard, then sung in one breath, three turns. Each landed turn moves the next
 * one up a semitone; the third is sung without the voice line. After it, three more can follow, a little higher. An exercise gives
 * its `patterns` and its words (`help`, and `voice.<id>.*`: `title`, `progress`, `notes`, `done`); the ones about the notes sung are
 * the same for all (`voice.pattern.*`).
 */
export default function PatternExercise<P extends Pattern>({ id, patterns, tune, running, help, mic, settings, range, dayStreak, onEnding, onHome }: PatternExerciseProps<P>) {
  const { t, noteName, spokenNoteName } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenNotes = useSpokenNotes();
  const [order, setOrder] = useState(() => shuffled(patterns, Math.random));
  const patternOf = useCallback((turn: number) => order[turn % order.length]!, [order]);
  const widest = Math.max(...patterns.map(spanOf));
  const rootOf = useCallback((at: Flow<PatternVerdict>) => patternRoot(range, patternOf(at.turn), climbed(at), widest), [range, patternOf, widest]);
  const notesOf = useCallback((at: Flow<PatternVerdict>) => patternNotes(rootOf(at), patternOf(at.turn)), [rootOf, patternOf]);
  const rules = useMemo(() => ({
    reached: () => false,
    judge: (samples: Flow<PatternVerdict>['samples'], at: Flow<PatternVerdict>) => patternRules(patternOf(at.turn), notesOf).judge(samples, at),
  }), [patternOf, notesOf]);
  const scaleOf = (notes: readonly number[]) => patternScale(Math.min(...notes), Math.max(...notes) - Math.min(...notes));
  /** One timbre for the whole pattern, that its lowest note can be heard in. */
  const sound = (notes: readonly number[]) => ({ volume: settings.volume, timbre: audibleTimbre(settings.timbre, Math.min(...notes)) });

  const drawing = useRef<VoiceDrawing>(null);
  /** Only while a `stepwise` pattern is sung. */
  const outline = useRef<Outline | null>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const { sounding, play, forget } = useSoundingNote();

  const run = useExerciseFlow<PatternVerdict>(mic, {
    rules,
    play(now) {
      const notes = notesOf(now);
      return play(guide(notes, patternOf(now.turn)), sound(notes));
    },
    onStep(now) {
      const notes = notesOf(now);
      const pattern = patternOf(now.turn);
      const singing = now.phase === 'sing';
      const { lines, current } = patternLines(now.samples, notes, pattern, scaleOf(notes), singing);
      const hidden = byEar(now);
      const last = now.samples.at(-1);
      outline.current = singing && pattern.stepwise && last ? follow(outline.current, current, last.time) : null;
      drawing.current?.draw(hidden ? [] : lines, singing, outline.current ? outline.current.shown : hidden ? current : null);
    },
    onEnding: ({ heard, landed }) => onEnding(heard, landed),
  });
  const { flow, retry, next, more, again } = run;
  const { phase, result } = flow;
  useEffect(() => {
    if (phase !== 'listen') forget();
  }, [phase, forget]);

  if (phase === 'ending') {
    const sung = flow.sung.filter(Boolean).length;
    return (
      <ExerciseEnding palette={settings.palette} title={t('voice.finished')} done={sung > 0 ? t.plural(`voice.${id}.done`, sung) : undefined} tune={tune}
        dayStreak={flow.heard ? dayStreak : null} onDone={onHome}
        onAgain={() => {
          setOrder(shuffled(patterns, Math.random));
          again();
        }} />
    );
  }

  const pattern = patternOf(flow.turn);
  const { degrees } = pattern;
  const root = rootOf(flow);
  const notes = notesOf(flow);
  const scale = scaleOf(notes);
  const timed = inTime(notes);
  const beats = timed.reduce((sum, note) => sum + note.beats, 0);
  const verdict = result?.heard ? result.verdict : null;
  const { kind, worst } = verdict ?? { kind: null, worst: null };
  /** Three more turns can follow: this one landed, and there is a semitone more in the safe range. */
  const higher = !!result?.landed && isLastTurn(flow) && patternRoot(range, pattern, climbed(flow) + 1, widest) > root;
  const miss = verdict?.miss && (kind === 'low' || kind === 'high') ? MISSES[kind][verdict.miss] : null;
  const said = worst === null || !miss ? '' : t(`voice.pattern.${miss}At`, { n: worst + 1, total: notes.length });
  const octaveKey = verdict && result?.landed ? octaveWord(verdict.octave) : null;
  const octave = octaveKey && t(octaveKey);
  const picture = t(`voice.${id}.notes`, { degrees: spokenNotes(pattern).join(', '), note: spokenNoteName(notes[0]!) });
  /**
   * Halfway between the note and the voice when it stands beside them, because under the lowest note and over the highest there
   * is no room, and when the voice is beyond those, further than the picture goes: a note sung an octave off.
   */
  const arrow = worst === null ? null : arrowTo(worst);

  function arrowTo(on: number) {
    const midi = notes[on]!;
    const sung = verdict!.sung[on]!;
    const up = kind === 'low';
    const end = up ? Math.min(...notes) : Math.max(...notes);
    const outside = midi === end;
    const beyond = up ? sung < end : sung > end;
    return {
      on, up, x: 50,
      y: heightOf(outside ? midi + Math.max(-1, Math.min(1, sung - midi)) / 2 : beyond ? (midi + sung) / 2 : sung, scale),
      beside: outside ? (on === notes.length - 1 ? 'left' as const : 'right' as const) : null,
    };
  }

  function compare(): void {
    if (verdict && worst !== null) void playSchedule(comparison(verdict.sung, notes, pattern, worst), sound(notes)).catch(() => undefined);
  }

  return (
    <ExerciseFrame
      palette={settings.palette}
      title={(phase !== 'ready' && running?.(pattern)) || t(`voice.${id}.title`)}
      task={t('voice.pattern.task')}
      help={help(pattern)}
      run={run}
      mainRef={mainRef}
      marks={`voice.${id}.progress`}
      onHome={onHome}
      action={phase === 'ready' || (result?.landed && !higher) ? null : { label: t(higher ? 'common.done' : result ? 'exercise.next' : 'sing.skip'), onClick: next }}
      result={!result ? null : !kind ? t('sing.noVoice')
        : miss ? <span><Spoken visible={t(`voice.pattern.${miss}`)} spoken={said} /></span>
          : <span>{t(`voice.pattern.${kind}`)}{octave && <span className="sr-only"> {octave}</span>}</span>}
      actions={higher ? (
        <HigherOffer onStay={next} onHigher={more} />
      ) : result && (
        <ResultActions landed={result.landed} heard={result.heard} again={kind === 'most' ? 'voice.pattern.listenAgain' : 'sing.retry'} mainRef={mainRef}
          onRetry={retry} onNext={next} onCompare={worst === null ? null : compare} />
      )}
    >
      <PitchDisplay
        kind="notes"
        ref={drawing}
        label={[picture, verdict && t('voice.hold.drawn'), said].filter(Boolean).join(' ')}
        scale={scale}
        noteCents={2 * toleranceOf(pattern)}
        notes={timed.map(({ midi, at, beats: length }) => ({ midi, from: at / beats, to: (at + length) / beats }))}
        names={degreeNames(degrees, notes, symbol, noteName)}
        sounding={phase === 'listen' ? sounding : null}
        arrow={arrow}
        faint={kind === 'most'}
      >
        {octave && <span className="absolute right-1 bottom-3.5 left-13 text-center text-[0.9375rem] leading-tight font-bold text-secondary-text short-portrait:bottom-2 short-portrait:text-sm short-landscape:bottom-1 short-landscape:text-sm">{octave}</span>}
      </PitchDisplay>
    </ExerciseFrame>
  );
}
