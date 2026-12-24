import { useEffect, useRef, type ReactNode } from 'react';
import { audibleTimbre } from '../../../core/audio/envelope';
import { useI18n } from '../../../core/i18n';
import { useDegreeSymbol } from '../../../core/music/components/useDegreeName';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { MicIcon, PlayIcon } from '../../../core/ui/components/icons';
import { ArrowRightIcon, HoldIcon, MicOffIcon } from '../../../core/ui/components/viewIcons';
import { useSoundingNote } from '../app/useSoundingNote';
import type { VoiceMic } from '../app/useVoiceScreen';
import { useWarmUp } from '../app/useWarmUp';
import { TUNE_CENTS, type VoiceOver } from '../logic/arpeggio';
import { freeScale, patternScale, timeInView, voiceLine, type Line } from '../logic/display';
import { voiceHeard } from '../logic/flow';
import { glideLine, glideNote, glideScale } from '../logic/glide';
import { nearTarget, STEADY_CENTS } from '../logic/hold';
import { PATTERN_SPAN, safeRange } from '../logic/notes';
import { scaleLines } from '../logic/scale';
import { cueOf, progress, SCALE, stepsDone, WARM_UP_MINUTES, type Cue, type StepId, type WarmUp as WarmUpState } from '../logic/warmUp';
import { BANDS } from './bands';
import BreathCircle from './BreathCircle';
import ExerciseEnding from './ExerciseEnding';
import GlideDisplay from './GlideDisplay';
import PitchDisplay, { type VoiceDrawing } from './PitchDisplay';
import StepMarks from './StepMarks';
import VoiceFrame, { MainAction, PauseButton, QuietAction, type Band } from './VoiceFrame';

/** The voice at the ending: small and then wide, or only the small one when steps were left out. */
const PART_TUNE = 'M150 150C172 150 178 118 194 118S216 150 236 150';
const FULL_TUNE = `${PART_TUNE}S264 58 290 58S322 140 344 140`;

/** Around a guide note: semitones in view. The voice line stops at the edge. */
const HUM_VIEW = 6;
const humScale = (note: number) => ({ top: note + HUM_VIEW / 2, semitones: HUM_VIEW });

const over = (...lines: Line[]): VoiceOver => ({ lines, current: null });

/** The voice over what the player's turn asks for; a glide keeps it in the rest that follows. */
function voiceOver(step: StepId, range: NoteRange, { samples, since }: WarmUpState, cue: Cue): VoiceOver {
  if (cue.kind === 'rest') return over(glideLine(samples, cue.glide, since - cue.glide.ms, glideScale(safeRange(range), cue.glide)));
  if (cue.kind !== 'sing') return over();
  if (cue.glide) return over(glideLine(samples, cue.glide, since, glideScale(safeRange(range), cue.glide)));
  const view = timeInView(samples, cue.ms);
  const notes = cue.notes.map(({ midi }) => midi);
  const [note] = notes;
  if (note === undefined) return over(voiceLine(samples, freeScale(samples), view));
  if (step === 'scale') return scaleLines(samples, notes, patternScale(note));
  const near = samples.map(({ time, midi }) => ({ time, midi: midi === null ? null : nearTarget(note, midi, HUM_VIEW / 2) }));
  return over(voiceLine(near, humScale(note), view));
}

/**
 * The warm-up, hands-free from the tap that opened it: steps on a clock, heard and sung in turns, the voice drawn as a line
 * and nothing graded. It can go on without the microphone. Skipping every step goes home, with no ending.
 */
export default function WarmUp({ mic, settings, range, dayStreak, onEnding, onHold, onHome }: {
  mic: VoiceMic;
  settings: Settings;
  range: NoteRange;
  dayStreak: number;
  /** An ending was reached: whether the voice was heard. */
  onEnding: (heard: boolean) => void;
  /** On to Hold a note. */
  onHold: () => void;
  onHome: () => void;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const symbol = useDegreeSymbol();
  const drawing = useRef<VoiceDrawing>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const { sounding, play, forget } = useSoundingNote();

  const run = useWarmUp(mic, range, {
    play: ({ glide, notes = [] }) => {
      const heard = glide ? [glideNote(glide)] : notes;
      return play(heard, { volume: settings.volume, timbre: audibleTimbre(settings.timbre, Math.min(...heard.map(({ midi }) => midi))) });
    },
    onStep(now, cue) {
      const { lines, current } = voiceOver(run.plan[now.step]!.id, range, now, cue);
      drawing.current?.draw(lines, now.phase === 'running' && cue.kind === 'sing', current);
    },
    onEnd(now) {
      if (stepsDone(now) === 0) onHome();
      else onEnding(now.heard);
    },
  });
  const { state, plan, problem } = run;
  const { phase, step } = state;
  const cue = cueOf(plan, state);
  const running = phase === 'running';
  const listening = running && cue.kind === 'listen';
  useEffect(() => {
    if (!listening) forget();
  }, [listening, forget]);

  // The title takes the focus from a button that is gone; a stop gives it to the way on.
  const wayOn = !running && problem?.kind !== 'requesting';
  useEffect(() => {
    (wayOn ? mainRef : titleRef).current?.focus();
  }, [wayOn, problem?.kind]);

  const { id } = plan[step]!;
  const { glide, notes = [] } = cue;
  const first = notes[0]?.midi;
  const last = notes.at(-1);
  const length = last ? last.at + last.duration : 1;
  /** Each note of the scale takes its place up to the next one. */
  const places = notes.map(({ midi, at }, i) => ({ midi, from: at / length, to: (notes[i + 1]?.at ?? length) / length }));

  if (phase === 'ended') {
    const done = stepsDone(state);
    // Every step was skipped: the home is on its way.
    if (done === 0) return null;
    const whole = done === plan.length;
    return (
      <ExerciseEnding
        palette={settings.palette}
        title={t(whole ? 'voice.warmUp.done' : 'voice.warmUp.part')}
        done={whole ? t('voice.warmUp.all', { n: done, min: WARM_UP_MINUTES }) : t('voice.warmUp.some', { n: done, total: plan.length })}
        tune={whole ? FULL_TUNE : PART_TUNE}
        dayStreak={state.heard ? dayStreak : null}
        next={state.heard ? { label: t('voice.hold.title'), icon: HoldIcon, onClick: onHold } : undefined}
        onDone={onHome}
      />
    );
  }

  const task = t(id === 'hum' && first !== undefined ? 'voice.warmUp.hum.note' : `voice.warmUp.${id}.task`);
  const drawn = state.mic ? t('voice.hold.drawn') : '';

  function band(): Band | null {
    if (phase === 'paused') return { ...BANDS.paused, word: t('voice.paused') };
    if (!running) return null;
    switch (cue.kind) {
      case 'in': return { ...BANDS.breathe, word: t('voice.breathe') };
      case 'out': return { ...BANDS.breathe, word: t('voice.breatheOut') };
      case 'listen': return { ...BANDS.listen, word: t('voice.listen') };
      case 'rest': return voiceHeard(state.samples) ? null : { ...BANDS.breathe, word: t('voice.warmUp.breathe') };
      case 'sing': return { ...BANDS.sing, icon: state.mic ? MicIcon : MicOffIcon, word: t(state.quiet ? 'voice.takeTime' : 'voice.turn') };
    }
  }

  function actions(): ReactNode {
    if (running) return <PauseButton onClick={run.pause} />;
    const main = { ref: mainRef, explained: problem !== null };
    const noMic = <QuietAction label={t('voice.warmUp.noMic')} onClick={run.withoutMic} />;
    if (problem?.kind === 'requesting') return noMic;
    if (problem?.kind === 'mic') {
      if (!problem.canRetry) return <MainAction {...main} icon={ArrowRightIcon} label={t('voice.warmUp.noMic')} onClick={run.withoutMic} />;
      return <><MainAction {...main} icon={MicIcon} label={t('sing.retry')} onClick={run.start} />{noMic}</>;
    }
    // The question about the microphone was dropped: the app was left before the answer.
    if (phase === 'waiting') return <><MainAction {...main} icon={PlayIcon} label={t('start.begin')} onClick={run.start} />{noMic}</>;
    return (
      <>
        <MainAction {...main} icon={PlayIcon} label={t('voice.resume')} onClick={run.start} />
        <QuietAction label={t('voice.warmUp.end')} onClick={run.end} />
      </>
    );
  }

  /** The step's picture. */
  function picture(): ReactNode {
    const sound = listening ? sounding : null;
    if (id === 'breathe') {
      const breath = running && (cue.kind === 'in' || cue.kind === 'out') ? { out: cue.kind === 'out', ms: cue.ms, count: state.second + 1 } : null;
      return <BreathCircle label={task} breath={breath} />;
    }
    if (glide) {
      return (
        <GlideDisplay ref={drawing} label={`${t('voice.warmUp.glide', { low: spokenNoteName(glide.low), high: spokenNoteName(glide.high) })} ${drawn}`}
          scale={glideScale(safeRange(range), glide)} glide={glide} small={glide.high - glide.low === PATTERN_SPAN} sounding={listening}
          names={[glide.high, glide.low].map((midi) => ({ midi, name: noteName(midi) }))}
          pace={id === 'lips' ? (running && cue.kind === 'sing' ? state : null) : undefined} />
      );
    }
    if (first === undefined) {
      return <PitchDisplay ref={drawing} label={`${task} ${drawn}`} scale={freeScale([])} noteCents={0} notes={[{ midi: 0, from: 0, to: 1 }]} names={[]} seconds={0} free />;
    }
    if (id === 'hum') {
      return (
        <PitchDisplay ref={drawing} label={`${t('voice.warmUp.hum.picture', { note: spokenNoteName(first) })} ${drawn}`} scale={humScale(first)} noteCents={2 * STEADY_CENTS}
          notes={places} names={[{ midi: first, name: noteName(first) }]} seconds={0} sounding={sound} />
      );
    }
    return (
      <PitchDisplay ref={drawing} label={`${t('voice.warmUp.scale.picture', { low: spokenNoteName(first), high: spokenNoteName(Math.max(...notes.map(({ midi }) => midi))) })} ${drawn}`}
        scale={patternScale(first)} noteCents={2 * TUNE_CENTS} notes={places} sounding={sound}
        names={SCALE.flatMap((degree, i) => (SCALE.indexOf(degree) === i ? [{ midi: notes[i]!.midi, name: symbol(degree), note: i === 0 ? noteName(first) : undefined }] : []))} />
    );
  }

  /** What helps, under the picture. */
  function hint(): string | null {
    if (!running) return null;
    if (id === 'lips') return cue.kind === 'sing' ? t('voice.warmUp.lips.soft') : null;
    if (!state.mic) return null;
    return id === 'breathe' ? t('voice.warmUp.micReady') : state.quiet ? t('voice.closer') : null;
  }

  return (
    <VoiceFrame
      palette={settings.palette}
      onHome={onHome}
      title={t(`voice.warmUp.${id}`)}
      titleRef={titleRef}
      task={task}
      help={t(`voice.warmUp.${id}.help`)}
      marks={phase === 'waiting' ? null : <StepMarks step={step} total={plan.length} progress={progress(plan, state)} />}
      action={phase === 'waiting' || problem?.kind === 'requesting' ? null : { label: t('sing.skip'), onClick: run.skip }}
      band={band()}
      result={running && cue.kind === 'rest' && voiceHeard(state.samples) ? t('voice.warmUp.smooth') : null}
      problem={problem}
      stopped={!running}
      actions={actions()}
    >
      {picture()}
      <p role="status" className="absolute inset-x-0 bottom-3.5 px-3.5 text-center text-sm leading-tight text-muted short-landscape:bottom-2.5">{hint()}</p>
    </VoiceFrame>
  );
}
