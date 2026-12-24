import { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import { playSchedule, type ScheduledNote } from '../../../core/audio/engine';
import { audibleTimbre } from '../../../core/audio/envelope';
import { useI18n } from '../../../core/i18n';
import { useDegreeSymbol, useSpokenDegree } from '../../../core/music/components/useDegreeName';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { micMessage } from '../../../core/singing/logic/mic';
import { firstClick } from '../../../core/ui/components/firstClick';
import { PlayIcon } from '../../../core/ui/components/icons';
import { Spoken } from '../../../core/ui/components/Spoken';
import { buttonClass, mainButtonClass } from '../../../core/ui/components/styles';
import { ArrowUpIcon } from '../../../core/ui/components/viewIcons';
import { useExerciseFlow } from '../app/useExerciseFlow';
import { useSoundingNote } from '../app/useSoundingNote';
import { arpeggioLines, arpeggioNotes, arpeggioRules, BEAT_MS, byEar, climbed, inTime, TUNE_CENTS, type Arpeggio, type ArpeggioVerdict } from '../logic/arpeggio';
import { heightOf, type Scale } from '../logic/display';
import { isLastTurn, type Flow } from '../logic/flow';
import { arpeggioRoot, PATTERN_SPAN } from '../logic/notes';
import ExerciseEnding from './ExerciseEnding';
import ExerciseFrame from './ExerciseFrame';
import PitchDisplay, { type VoiceDrawing } from './PitchDisplay';
import ResultActions from './ResultActions';

/** Semitones in view, and how many of them are above the highest note. */
const VIEW = { semitones: 10, above: 1.5 };
/** Silence between two notes of the guide (s). */
const GAP_S = 0.08;
/** Compare is heard at twice the pace, with a rest of one of its beats between the two. */
const COMPARE_BEAT_S = 0.5;
/** Three arpeggios, each a little higher: the voice at the ending. */
const TUNE = 'M150 150C159 150 159 168 168 168H177C180 168 179 124 182 124H191C194 124 193 91 196 91H205C208 91 207 124 210 124H219C222 124 221 158 224 158H233C236 158 235 114 238 114H247C250 114 249 81 252 81H261C264 81 263 114 266 114H275C278 114 277 148 280 148H289C292 148 291 104 294 104H303C306 104 305 71 308 71H317C320 71 319 104 322 104H331C334 104 333 148 336 148H345';

/** The notes in time for the engine, from `at` (s). */
const scheduled = (notes: readonly number[], beat: number, at = 0): ScheduledNote[] =>
  inTime(notes).map((note) => ({ midi: note.midi, at: at + note.at * beat, duration: note.beats * beat - GAP_S }));

/**
 * Arpeggios: heard, then sung in one breath, three turns. Each landed turn moves the next one up a semitone; the third is
 * sung without the voice line. After it, three more can follow, a little higher.
 */
export default function ArpeggioExercise({ arpeggio, settings, range, dayStreak, onPractised, onHome }: {
  arpeggio: Arpeggio;
  settings: Settings;
  range: NoteRange;
  dayStreak: number;
  /** The ending was reached with the voice heard: the day counts. `landed`: per turn. */
  onPractised: (landed: readonly boolean[]) => void;
  onHome: () => void;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  const { degrees } = arpeggio;
  const rootOf = useCallback((at: Flow<ArpeggioVerdict>) => arpeggioRoot(range, climbed(at)), [range]);
  const notesOf = useCallback((at: Flow<ArpeggioVerdict>) => arpeggioNotes(rootOf(at), degrees), [rootOf, degrees]);
  const rules = useMemo(() => arpeggioRules(notesOf), [notesOf]);
  const scaleOf = (root: number): Scale => ({ top: root + PATTERN_SPAN + VIEW.above, semitones: VIEW.semitones });
  const sound = (root: number) => ({ volume: settings.volume, timbre: audibleTimbre(settings.timbre, root) });

  const drawing = useRef<VoiceDrawing>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const offerRef = useRef<HTMLParagraphElement>(null);
  const offerId = useId();
  const { sounding, play, forget } = useSoundingNote();

  const { flow, micStatus, audioError, start, retry, next, more, again } = useExerciseFlow<ArpeggioVerdict>({
    rules,
    play: (now) => play(scheduled(notesOf(now), BEAT_MS / 1000), sound(rootOf(now))),
    onStep(now) {
      const { lines, current } = arpeggioLines(now.samples, notesOf(now), scaleOf(rootOf(now)), now.phase === 'sing');
      const hidden = byEar(now);
      drawing.current?.draw(hidden ? [] : lines, now.phase === 'sing', hidden ? current : null);
    },
    onEnding(ended) {
      if (ended.heard) onPractised(ended.landed);
    },
  });
  const { phase, turn, tries, result } = flow;
  useEffect(() => {
    if (phase !== 'listen') forget();
  }, [phase, forget]);

  // The title takes the focus from a button that is gone; the result gives it to the way on, or to the question.
  useEffect(() => {
    (phase === 'result' ? offerRef.current ?? mainRef.current : titleRef.current)?.focus();
  }, [phase, turn, tries]);

  if (phase === 'ending') {
    const sung = flow.sung.filter(Boolean).length;
    return (
      <ExerciseEnding palette={settings.palette} title={t('voice.finished')} done={sung > 0 ? t.plural('voice.arpeggio.done', sung) : undefined} tune={TUNE}
        dayStreak={flow.heard ? dayStreak : null} onDone={onHome} onAgain={again} />
    );
  }

  const root = rootOf(flow);
  const notes = notesOf(flow);
  const scale = scaleOf(root);
  const timed = inTime(notes);
  const beats = timed.reduce((sum, note) => sum + note.beats, 0);
  const verdict = result?.heard ? result.verdict : null;
  const { kind, worst } = verdict ?? { kind: null, worst: null };
  /** Three more turns can follow: this one landed, and there is a semitone more in the safe range. */
  const higher = !!result?.landed && isLastTurn(flow) && arpeggioRoot(range, climbed(flow) + 1) > root;
  const said = worst === null ? '' : t(`voice.arpeggio.${kind === 'low' ? 'lowAt' : 'highAt'}`, { n: worst + 1, total: notes.length });
  const octave = !verdict || kind !== 'landed' || verdict.octave === 0 ? null
    : t(verdict.octave === -1 ? 'voice.arpeggio.octaveBelow' : verdict.octave === 1 ? 'voice.arpeggio.octaveAbove' : 'voice.arpeggio.octaves');
  const picture = t('voice.arpeggio.notes', { degrees: degrees.map(spokenDegree).join(', '), note: spokenNoteName(root) });
  const mode = t(`functional.mode.${arpeggio.mode}`);
  const problem = micMessage(micStatus);
  const message = phase !== 'ready' ? null : audioError ? t('exercise.audioError', { label: t('start.begin') }) : problem && t(problem.key);

  function compare(): void {
    if (!verdict) return;
    const mine = scheduled(verdict.sung, COMPARE_BEAT_S);
    void playSchedule([...mine, ...scheduled(notes, COMPARE_BEAT_S, (beats + 1) * COMPARE_BEAT_S)], sound(root)).catch(() => undefined);
  }

  return (
    <ExerciseFrame
      palette={settings.palette}
      title={t('voice.arpeggio.title')}
      titleRef={titleRef}
      task={t('voice.arpeggio.task')}
      help={t('voice.arpeggio.help')}
      phase={phase}
      turn={turn}
      marks="voice.arpeggio.progress"
      onHome={onHome}
      action={phase === 'ready' || (result?.landed && !higher) ? null : { label: t(higher ? 'common.done' : result ? 'exercise.next' : 'sing.skip'), onClick: next }}
      chip={phase === 'ready' && <span className="text-base font-bold">{t('voice.arpeggio.level', { n: arpeggio.level, mode })}</span>}
      result={!result ? null : !kind ? t('sing.noVoice')
        : worst !== null ? <span><Spoken visible={t(`voice.arpeggio.${kind}`)} spoken={said} /></span>
          : <span>{t(`voice.arpeggio.${kind}`)}{octave && <span className="sr-only"> {octave}</span>}</span>}
      actions={phase === 'ready' ? (
        <button type="button" onClick={firstClick(start)} className={`${mainButtonClass} w-full`}>
          <PlayIcon className="text-xl" /> {t('start.begin')}
        </button>
      ) : higher ? (
        <>
          <div className="text-center">
            <p ref={offerRef} id={offerId} tabIndex={-1} className="text-xl leading-tight font-extrabold outline-none short-portrait:text-lg short-landscape:text-lg">{t('voice.arpeggio.ask')}</p>
            <p id={`${offerId}-easy`} className="text-[0.9375rem] leading-tight text-muted short-portrait:text-sm">{t('voice.arpeggio.easy')}</p>
          </div>
          <div role="group" aria-labelledby={offerId} aria-describedby={`${offerId}-easy`} className="flex w-full gap-3 short-landscape:gap-2">
            <button type="button" onClick={firstClick(next)} className={`${buttonClass} min-h-15 flex-1 px-3`}>{t('exercise.suggestionDismiss')}</button>
            <button type="button" onClick={firstClick(more)} className={`${buttonClass} min-h-15 flex-1 px-3`}><ArrowUpIcon className="text-[1.375rem]" /> {t('voice.arpeggio.higher')}</button>
          </div>
        </>
      ) : result && (
        <ResultActions landed={result.landed} heard={result.heard} again={kind === 'most' ? 'voice.arpeggio.listenAgain' : 'sing.retry'} mainRef={mainRef}
          onRetry={retry} onNext={next} onCompare={worst === null ? null : compare} />
      )}
    >
      <PitchDisplay
        ref={drawing}
        label={[picture, verdict && t('voice.hold.drawn'), said].filter(Boolean).join(' ')}
        scale={scale}
        noteCents={2 * TUNE_CENTS}
        notes={timed.map(({ midi, at, beats: length }) => ({ midi, from: at / beats, to: (at + length) / beats }))}
        names={degrees.flatMap((degree, i) => (degrees.indexOf(degree) === i ? [{ midi: notes[i]!, name: symbol(degree), note: degree === '1' ? noteName(root) : undefined }] : []))}
        sounding={phase === 'listen' ? sounding : null}
        arrow={worst === null ? null : { on: worst, x: 50, y: heightOf(verdict!.sung[worst]!, scale), up: kind === 'low' }}
        faint={kind === 'most'}
      >
        {octave && <span className="absolute inset-x-0 bottom-3.5 px-3.5 text-center text-[0.9375rem] leading-tight font-bold text-secondary-text">{octave}</span>}
      </PitchDisplay>
      {message && <p role="alert" className="absolute inset-x-5 bottom-[5%] text-center text-[0.9375rem] leading-snug text-muted">{message}</p>}
    </ExerciseFrame>
  );
}
