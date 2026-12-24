import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playNote, playSequence } from '../../../core/audio/engine';
import { audibleTimbre } from '../../../core/audio/envelope';
import { useI18n } from '../../../core/i18n';
import type { NoteRange } from '../../../core/music/logic/voices';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import type { Sample } from '../../../core/singing/logic/attempt';
import { micMessage } from '../../../core/singing/logic/mic';
import { firstClick } from '../../../core/ui/components/firstClick';
import { ChevronDownIcon, PlayIcon } from '../../../core/ui/components/icons';
import { Spoken } from '../../../core/ui/components/Spoken';
import { chipClass, mainButtonClass } from '../../../core/ui/components/styles';
import { useExerciseFlow } from '../app/useExerciseFlow';
import type { VoiceStore } from '../app/useVoiceStore';
import { HOLD_GOALS } from '../logic/data';
import { timeInView, voiceLine, type Scale, type Window } from '../logic/display';
import type { Flow } from '../logic/flow';
import { changeHold, moveTo, offered, stay } from '../logic/growth';
import { heldMs, holdRules, nearTarget, STEADY_CENTS, type HoldVerdict } from '../logic/hold';
import { easyNote, safeRange } from '../logic/notes';
import EasyNoteSheet from './EasyNoteSheet';
import ExerciseEnding from './ExerciseEnding';
import ExerciseFrame from './ExerciseFrame';
import LevelOffer from './LevelOffer';
import PitchDisplay, { type VoiceDrawing } from './PitchDisplay';
import ResultActions from './ResultActions';

/** How long the note is heard (s): enough to take it in, whatever the goal. */
const GUIDE_S = 2;
/** Semitones in view, and where the note is in them, from the top. */
const VIEW = { semitones: 6, note: 0.42 };
/** The voice line stops this far (semitones) from the note, clear of the seconds below it. */
const LINE_REACH = 2.1;

/** The seconds in view: in a result, always the longest stretch from its start. */
const view = ({ samples, result }: Flow<HoldVerdict>, goalMs: number): Window => timeInView(samples, goalMs, result?.heard ? result.verdict.start : undefined);

/** Hold a note: one easy note, as steady as possible, for the goal's seconds; three turns. The next goal is offered on Ready. */
export default function HoldExercise({ settings, range, store: { data, update }, dayStreak, onPractised, onHome }: {
  settings: Settings;
  range: NoteRange;
  store: VoiceStore;
  dayStreak: number;
  /** The ending was reached with the voice heard: the day counts. `landed`: per turn. */
  onPractised: (landed: readonly boolean[]) => void;
  onHome: () => void;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const note = easyNote(range, data.easyNote);
  const goal = data.hold.level;
  const nextGoal = offered(data.hold, HOLD_GOALS);
  const [choosingNote, setChoosingNote] = useState(false);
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
      drawing.current?.draw([voiceLine(drawn(now.samples), scale, view(now, goalMs))], now.phase === 'sing');
      if (live.current) live.current.textContent = t('voice.seconds', { n: Math.min(goal, Math.floor(heldMs(now.samples) / 1000)) });
    },
    onEnding(ended) {
      if (ended.heard) onPractised(ended.landed);
    },
  });
  const { phase, turn, tries, result } = flow;

  // The title takes the focus from a button that is gone; the result gives it to the way on.
  useEffect(() => {
    (phase === 'result' ? mainRef : titleRef).current?.focus();
  }, [phase, turn, tries, nextGoal]);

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
  const lineEnd = up || down ? voiceLine(drawn(flow.samples.filter((s) => s.midi !== null)), scale, view(flow, goalMs)).dot : null;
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
        <button type="button" onClick={() => setChoosingNote(true)} aria-haspopup="dialog" className={`${chipClass} text-base`}>
          <span><Spoken visible={t('voice.note', { note: noteName(note) })} spoken={t('voice.note', { note: spokenNoteName(note) })} /></span>
          <ChevronDownIcon className="-mr-1 shrink-0" />
        </button>
      )}
      result={sentence && <span>{sentence}{seconds && <span className="sr-only"> {seconds}</span>}</span>}
      actions={phase === 'ready' ? nextGoal !== null ? (
        <LevelOffer
          question={t('voice.hold.offer', { n: nextGoal })}
          accept={t('voice.hold.tryGoal', { n: nextGoal })}
          onAccept={() => update(changeHold((hold) => moveTo(hold, nextGoal)))}
          onStay={() => update(changeHold(stay))}
        />
      ) : (
        <button type="button" onClick={firstClick(start)} className={`${mainButtonClass} w-full`}>
          <PlayIcon className="text-xl" /> {t('start.begin')}
        </button>
      ) : result && (
        <ResultActions landed={result.landed} heard={result.heard} mainRef={mainRef} onRetry={retry} onNext={next} onCompare={up || down ? compare : null} />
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
        sounding={phase === 'listen' ? 0 : null}
        arrow={lineEnd && { on: 0, ...lineEnd, up: !!up }}
      >
        <span className="absolute inset-x-0 bottom-[5%] text-center">
          <span ref={live} hidden={phase !== 'sing'} className="text-[3.5rem] leading-none font-extrabold text-secondary-text tabular-nums short-portrait:text-4xl short-landscape:text-4xl" />
          {seconds && <span className="text-xl leading-none text-muted">{seconds}</span>}
        </span>
      </PitchDisplay>
      {message && <p role="alert" className="absolute inset-x-5 bottom-[5%] text-center text-[0.9375rem] leading-snug text-muted">{message}</p>}
      <EasyNoteSheet
        open={choosingNote}
        note={note}
        range={safeRange(range)}
        onChange={(next) => update((now) => ({ ...now, easyNote: next }))}
        onListen={() => playNote(note, { ...options, duration: GUIDE_S })}
        onClose={() => setChoosingNote(false)}
      />
    </ExerciseFrame>
  );
}
