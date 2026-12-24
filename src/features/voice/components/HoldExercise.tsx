import { useCallback, useEffect, useMemo, useRef } from 'react';
import { playNote, playSequence } from '../../../core/audio/engine';
import { audibleTimbre } from '../../../core/audio/envelope';
import { useI18n } from '../../../core/i18n';
import type { NoteRange } from '../../../core/music/logic/voices';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import type { Sample } from '../../../core/singing/logic/attempt';
import { micMessage } from '../../../core/singing/logic/mic';
import { firstClick } from '../../../core/ui/components/firstClick';
import { PlayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { Spoken } from '../../../core/ui/components/Spoken';
import { buttonClass, mainButtonClass } from '../../../core/ui/components/styles';
import { ArrowRightIcon, ReplayIcon } from '../../../core/ui/components/viewIcons';
import { useExerciseFlow } from '../app/useExerciseFlow';
import { voiceLine, type Scale, type Window } from '../logic/display';
import type { Flow } from '../logic/flow';
import { heldMs, HOLD_GOALS, holdRules, nearTarget, STEADY_CENTS, type HoldVerdict } from '../logic/hold';
import { holdNote } from '../logic/notes';
import ExerciseEnding from './ExerciseEnding';
import ExerciseFrame from './ExerciseFrame';
import PitchDisplay, { type VoiceDrawing } from './PitchDisplay';

/** How long the note is heard (s): enough to take it in, whatever the goal. */
const GUIDE_S = 2;
/** Semitones in view, and where the note is in them, from the top. */
const VIEW = { semitones: 6, note: 0.42 };
/** The voice line stops this far (semitones) from the note, clear of the seconds below it. */
const LINE_REACH = 2.1;

/** The icons leave the room to the words on small phones. */
const actionIcon = 'text-[1.375rem] short-portrait:hidden short-landscape:hidden';

/** The time to show: the goal from the first voice; past it, what was sung last, and always the longest stretch from its start. */
function timeInView(flow: Flow<HoldVerdict>, goalMs: number): Window {
  const first = flow.samples.find((s) => s.midi !== null)?.time ?? 0;
  const now = flow.samples.at(-1)?.time ?? 0;
  const from = Math.max(first, now - goalMs);
  return { from: flow.result?.heard ? Math.min(from, flow.result.verdict.start) : from, ms: goalMs };
}

/** Hold a note: one easy note, as steady as possible, for the goal's seconds; three turns. */
export default function HoldExercise({ settings, range, dayStreak, onPractised, onHome }: {
  settings: Settings;
  range: NoteRange;
  dayStreak: number;
  /** The ending was reached with the voice heard: the day counts. */
  onPractised: () => void;
  onHome: () => void;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const note = holdNote(range);
  const goal = HOLD_GOALS[0];
  const goalMs = goal * 1000;
  const rules = useMemo(() => holdRules(note, goal), [note, goal]);
  const scale = useMemo<Scale>(() => ({ top: note + VIEW.note * VIEW.semitones, semitones: VIEW.semitones }), [note]);
  const options = { ...playOptions(settings), timbre: audibleTimbre(settings.timbre, note) };

  const drawing = useRef<VoiceDrawing>(null);
  const live = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  /** The voice in the octave of the note, near enough to be drawn. */
  const drawn = useCallback((samples: readonly Sample[]) => samples.map(({ time, midi }) => ({ time, midi: midi === null ? null : nearTarget(note, midi, LINE_REACH) })), [note]);

  const { flow, micStatus, audioError, start, retry, next, again } = useExerciseFlow<HoldVerdict>({
    rules,
    play: () => playNote(note, { ...options, duration: GUIDE_S }),
    onStep(now) {
      drawing.current?.draw(drawn(now.samples), timeInView(now, goalMs), now.phase === 'sing');
      if (live.current) live.current.textContent = t('voice.seconds', { n: Math.min(goal, Math.floor(heldMs(now.samples) / 1000)) });
    },
    onEnding(ended) {
      if (ended.heard) onPractised();
    },
  });
  const { phase, turn, tries, result } = flow;

  // The title takes the focus from a button that is gone; the result gives it to the way on.
  useEffect(() => {
    (phase === 'result' ? mainRef : titleRef).current?.focus();
  }, [phase, turn, tries]);

  if (phase === 'ending') {
    const sung = flow.sung.filter(Boolean).length;
    return (
      <ExerciseEnding palette={settings.palette} title={t('voice.finished')} done={sung > 0 ? t.plural('voice.hold.done', sung) : undefined}
        dayStreak={flow.heard ? dayStreak : null} onDone={onHome} onAgain={again} />
    );
  }

  const verdict = result?.heard ? result.verdict : null;
  const missed = result !== null && !result.landed;
  const up = verdict && (verdict.kind === 'low' || verdict.kind === 'down');
  const down = verdict && (verdict.kind === 'high' || verdict.kind === 'up');
  const lineEnd = up || down ? voiceLine(drawn(flow.samples.filter((s) => s.midi !== null)), scale, timeInView(flow, goalMs)).dot : null;
  const sentence = !result ? null
    : !verdict ? t('sing.noVoice')
      : verdict.kind !== 'short' ? t(`voice.hold.${verdict.kind}`)
        : verdict.seconds > 0 ? t.plural('voice.hold.short', verdict.seconds) : t('voice.hold.brief');
  const seconds = verdict && verdict.seconds > 0 ? t('voice.hold.seconds', { n: verdict.seconds, goal }) : null;
  const problem = micMessage(micStatus);
  const message = phase !== 'ready' ? null : audioError ? t('exercise.audioError', { label: t('start.begin') }) : problem && t(problem.key);
  const picture = t('voice.hold.notes', { note: spokenNoteName(note), goal });

  function compare(): void {
    if (verdict) void playSequence([verdict.sung, note], options).catch(() => undefined);
  }

  return (
    <ExerciseFrame
      palette={settings.palette}
      title={t('voice.hold.title')}
      titleRef={titleRef}
      task={t('voice.hold.task')}
      help={t('voice.hold.help')}
      phase={phase}
      turn={turn}
      onHome={onHome}
      action={phase === 'ready' || result?.landed ? null : { label: t(missed ? 'exercise.next' : 'sing.skip'), onClick: next }}
      chip={phase === 'ready' && (
        <span className="text-base font-bold">
          <Spoken visible={t('voice.note', { note: noteName(note) })} spoken={t('voice.note', { note: spokenNoteName(note) })} />
        </span>
      )}
      result={sentence && <span>{sentence}{seconds && <span className="sr-only"> {seconds}</span>}</span>}
      actions={phase === 'ready' ? (
        <button type="button" onClick={firstClick(start)} className={`${mainButtonClass} w-full`}>
          <PlayIcon className="text-xl" /> {t('start.begin')}
        </button>
      ) : result && (
        <>
          {!result.heard && <p id="voice-closer" className="leading-snug text-muted">{t('voice.closer')}</p>}
          <div className="flex w-full gap-3 short-landscape:max-[40rem]:flex-col-reverse short-landscape:max-[40rem]:gap-2">
            {result.landed ? (
              <button type="button" onClick={firstClick(retry)} className={`${buttonClass} min-h-15 flex-1 px-3 short-landscape:min-h-13`}>
                <ReplayIcon className={actionIcon} /> {t('voice.again')}
              </button>
            ) : (up || down) && (
              <button type="button" onClick={firstClick(compare)} aria-label={t('sing.compareLabel')} className={`${buttonClass} min-h-15 flex-1 px-3 short-landscape:min-h-13`}>
                <SpeakerIcon className={actionIcon} /> {t('sing.compare')}
              </button>
            )}
            <button ref={mainRef} type="button" onClick={firstClick(result.landed ? next : retry)} aria-describedby={result.heard ? undefined : 'voice-closer'} className={`${mainButtonClass} flex-[1.3] px-3 short-landscape:max-[40rem]:text-base`}>
              {result.landed
                ? <>{t('exercise.next')} <ArrowRightIcon className={actionIcon} /></>
                : <><ReplayIcon className={actionIcon} /> {t('sing.retry')}</>}
            </button>
          </div>
        </>
      )}
    >
      <PitchDisplay
        ref={drawing}
        label={verdict ? `${picture} ${t('voice.hold.drawn')}` : picture}
        scale={scale}
        noteCents={2 * STEADY_CENTS}
        notes={[{ midi: note, from: 0, to: 1 }]}
        names={[{ midi: note, name: noteName(note) }]}
        seconds={goal}
        sounding={phase === 'listen'}
        arrow={lineEnd && { ...lineEnd, up: !!up }}
      >
        <span className="absolute inset-x-0 bottom-[5%] text-center">
          <span ref={live} hidden={phase !== 'sing'} className="text-[3.5rem] leading-none font-extrabold text-secondary-text tabular-nums short-portrait:text-4xl short-landscape:text-4xl" />
          {seconds && <span className="text-xl leading-none text-muted">{seconds}</span>}
        </span>
      </PitchDisplay>
      {message && <p role="alert" className="absolute inset-x-5 bottom-[5%] text-center text-[0.9375rem] leading-snug text-muted">{message}</p>}
    </ExerciseFrame>
  );
}
