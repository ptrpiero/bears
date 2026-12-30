/**
 * The warm-up: its steps as data (`warmUpSteps`, with or without the glides), the notes they ask of a range (`warmUpPlan`),
 * and its clock, a pure state machine that reads no time by itself (every event carries it). `useWarmUp` drives it. Nothing
 * here is graded.
 *
 * A step is a list of cycles and a cycle a list of cues, each with its length: one breath in and out, or a Listen and the
 * player's turn on the same notes or the same glide, with a rest where one is needed. The cues follow one another by
 * themselves, on time whether or not a voice is heard. A pause stops the clock, and Resume starts the cycle again: nobody can
 * go on from the middle of a sound or of a breath.
 */
import { DEGREE_SEMITONES } from '../../../core/music/logic/degrees';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Sample } from '../../../core/singing/logic/attempt';
import { QUIET_AFTER_SOUND_MS, voiceHeard } from './flow';
import type { Glide } from './glide';
import { PATTERN_SPAN, safeRange, startNote, type TimedNote } from './notes';
import type { Pattern } from './pattern';
import { SCALE } from './scale';

const BREATHS = 3;
const IN_MS = 4000;
const OUT_MS = 6000;

const FREE_HUM_MS = 9000;
/** Guide notes of Hum, each a semitone above the one before. */
const GUIDES = 4;
const HUM_LISTEN_MS = 3000;
const HUM_SING_MS = 6000;
/** How long a guide note sounds (s). */
const HUM_S = 2;

/** Lip trills, each a semitone above the one before; the next Listen is the rest between two. */
const TRILLS = 5;
/** Up and back. */
const TRILL_MS = 4000;
const TRILL_LISTEN_MS = 5000;

/** Up and back, small or whole. */
const SIREN_MS = 8000;
const SIREN_LISTEN_MS = 9000;
const SIREN_REST_MS = 3000;

/** Semitones above the start note, one per scale. */
const SCALE_CLIMB = [0, 1, 2, 1, 0];
/** The scale's beats in a minute, so that five scales, heard and sung, leave time to breathe. Its own: the exercise's tempo can change without it. */
const SCALE_TEMPO = 88;
/** The scale with two notes for each beat. It is only drawn, with the usual bands. */
export const QUICK_SCALE: Pattern = { ...SCALE, tempo: 2 * SCALE_TEMPO, tolerance: undefined };
export const SCALE_NOTE_MS = 60_000 / QUICK_SCALE.tempo;
const SCALE_LISTEN_MS = 4500;
const SCALE_SING_MS = 7500;
/** Silence between two notes of the scale (s). */
const SCALE_GAP_S = 0.04;

/** In the player's turn, after this long without a voice: "Take your time". */
export const QUIET_HINT_MS = 3000;
/** The clock keeps its time when a tick comes late, up to this much (ms). Later than that the phone was asleep. */
const MAX_LAG_MS = 250;

export type StepId = 'breathe' | 'hum' | 'lips' | 'siren' | 'scale';

/** What is heard and then sung: notes (none: any note), or a glide. */
export type Asked = { notes: readonly TimedNote[]; glide?: undefined } | { glide: Glide; notes?: undefined };

export type Cue =
  | { kind: 'in' | 'out'; ms: number; glide?: undefined; notes?: undefined }
  | ({ kind: 'listen'; ms: number } & Asked)
  /** The player's turn. */
  | ({ kind: 'sing'; ms: number } & Asked)
  /** After a glide, which stays on screen with the voice. */
  | { kind: 'rest'; ms: number; glide: Glide; notes?: undefined };

interface StepRules {
  id: StepId;
  /** The voice may well not be heard: nothing is said about it. */
  soft?: true;
  /** The length of the step: its cues add up to it. */
  ms: number;
  cycles: (range: NoteRange) => readonly (readonly Cue[])[];
}

export interface Step {
  id: StepId;
  soft?: true;
  ms: number;
  cycles: readonly (readonly Cue[])[];
}

/** The guide, then the player's turn on the same. */
const heardThenSung = (asked: Asked, listenMs: number, singMs: number): Cue[] =>
  [{ kind: 'listen', ms: listenMs, ...asked }, { kind: 'sing', ms: singMs, ...asked }];

/** Up a fifth and back, from the start note or `up` semitones above it. */
function fifth(range: NoteRange, up: number, ms: number): Glide {
  const low = startNote(range, up);
  return { low, high: low + PATTERN_SPAN, ms };
}

/** Every step in order; `warmUpSteps` gives the ones to show. A new one needs only its place here and its words (`voice.warmUp.*`), its icon (`components/stepIcons.ts`) and its picture (`components/WarmUp.tsx`). */
const STEPS: readonly StepRules[] = [
  {
    id: 'breathe',
    ms: 30_000,
    cycles: () => Array.from({ length: BREATHS }, () => [{ kind: 'in', ms: IN_MS }, { kind: 'out', ms: OUT_MS }]),
  },
  {
    id: 'hum',
    ms: 45_000,
    cycles: (range) => [
      [{ kind: 'sing', ms: FREE_HUM_MS, notes: [] }],
      ...Array.from({ length: GUIDES }, (_, up) => heardThenSung({ notes: [{ midi: startNote(range, 0) + up, at: 0, duration: HUM_S }] }, HUM_LISTEN_MS, HUM_SING_MS)),
    ],
  },
  {
    id: 'lips',
    ms: 45_000,
    soft: true,
    cycles: (range) => Array.from({ length: TRILLS }, (_, up) => heardThenSung({ glide: fifth(range, up, TRILL_MS) }, TRILL_LISTEN_MS, TRILL_MS)),
  },
  {
    id: 'siren',
    ms: 60_000,
    cycles: (range) => {
      const small = fifth(range, 0, SIREN_MS);
      return [small, small, { ...safeRange(range), ms: SIREN_MS }].map((glide) => [
        ...heardThenSung({ glide }, SIREN_LISTEN_MS, SIREN_MS), { kind: 'rest', ms: SIREN_REST_MS, glide },
      ]);
    },
  },
  {
    id: 'scale',
    ms: 60_000,
    cycles: (range) => SCALE_CLIMB.map((up) => heardThenSung({ notes: scaleNotes(startNote(range, up)) }, SCALE_LISTEN_MS, SCALE_SING_MS)),
  },
];

/** The scale in time: one length each, and two for the last. */
function scaleNotes(root: number): TimedNote[] {
  const length = SCALE_NOTE_MS / 1000;
  return SCALE.degrees.map((degree, i) => ({
    midi: root + DEGREE_SEMITONES[degree],
    at: i * length,
    duration: (i === SCALE.degrees.length - 1 ? 2 : 1) * length - SCALE_GAP_S,
  }));
}

/** The steps shown only with the glides on. */
const GLIDE_STEPS: readonly StepId[] = ['lips', 'siren'];

/** The steps of the warm-up. Which of the two a build shows is decided in `app/shownSteps.ts`. */
export function warmUpSteps(glides: boolean): readonly StepRules[] {
  return glides ? STEPS : STEPS.filter(({ id }) => !GLIDE_STEPS.includes(id));
}

/** Whole minutes of these steps, as the player reads them. */
export function warmUpMinutes(steps: readonly { ms: number }[]): number {
  return Math.round(steps.reduce((sum, { ms }) => sum + ms, 0) / 60_000);
}

/** The steps for a range: every note is inside its safe range. */
export function warmUpPlan(steps: readonly StepRules[], range: NoteRange): Step[] {
  return steps.map(({ cycles, ...step }) => ({ ...step, cycles: cycles(range) }));
}

export interface WarmUp {
  /** `waiting`: the microphone has not answered yet, and the clock has not started. */
  phase: 'waiting' | 'running' | 'paused' | 'ended';
  /** Where it is: the step, its cycle and the cue of the cycle, from 0. */
  step: number;
  cycle: number;
  cue: number;
  /** When the cue began (ms). */
  since: number;
  /** Whole seconds of the cue gone by. */
  second: number;
  /** When the last sound ends (ms): infinite until it is known to play. */
  soundEnd: number;
  /** The player goes on with the microphone. */
  mic: boolean;
  /** What was sung in this cue, or in the one before a rest. */
  samples: readonly Sample[];
  /** Nothing has been heard in this turn for a while. */
  quiet: boolean;
  /** The voice was heard at some point: the day counts at the ending. */
  heard: boolean;
  /** Per step, whether it ran to its end. */
  done: readonly boolean[];
}

export type WarmUpEvent =
  /** The microphone answered, or the player goes on without it; also Resume. */
  | { type: 'start'; now: number; mic: boolean }
  /** The notes of Listen are scheduled and end at `until`. */
  | { type: 'sounding'; until: number }
  | { type: 'tick'; now: number }
  | { type: 'frame'; sample: Sample }
  | { type: 'skip'; now: number }
  | { type: 'pause' }
  /** The rest is left out. */
  | { type: 'end' };

export function initialWarmUp(plan: readonly Step[]): WarmUp {
  return {
    phase: 'waiting', step: 0, cycle: 0, cue: 0, since: 0, second: 0, soundEnd: 0, mic: true,
    samples: [], quiet: false, heard: false, done: plan.map(() => false),
  };
}

export function cueOf(plan: readonly Step[], { step, cycle, cue }: Pick<WarmUp, 'step' | 'cycle' | 'cue'>): Cue {
  return plan[step]!.cycles[cycle]![cue]!;
}

/** How much of the step has gone by, from 0 to 1. */
export function progress(plan: readonly Step[], { step, cycle, cue, second }: WarmUp): number {
  const { cycles, ms } = plan[step]!;
  const before = [...cycles.slice(0, cycle).flat(), ...cycles[cycle]!.slice(0, cue)].reduce((sum, past) => sum + past.ms, 0);
  return Math.min(1, (before + second * 1000) / ms);
}

export function stepsDone({ done }: WarmUp): number {
  return done.filter(Boolean).length;
}

type Place = Pick<WarmUp, 'step' | 'cycle' | 'cue'>;

/** `at` from its beginning. */
function cueFrom(plan: readonly Step[], state: WarmUp, at: Place, since: number): WarmUp {
  const { kind } = cueOf(plan, at);
  return {
    ...state, ...at, since, second: 0, soundEnd: kind === 'listen' ? Infinity : state.soundEnd,
    samples: kind === 'rest' ? state.samples : [], quiet: false,
  };
}

const ended = (state: WarmUp): WarmUp => ({ ...state, phase: 'ended', samples: [], quiet: false });

/** The next step from its beginning, or the ending. */
function nextStep(plan: readonly Step[], state: WarmUp, since: number): WarmUp {
  return state.step + 1 < plan.length ? cueFrom(plan, state, { step: state.step + 1, cycle: 0, cue: 0 }, since) : ended(state);
}

function nextCue(plan: readonly Step[], state: WarmUp, since: number): WarmUp {
  const { step, cycle, cue } = state;
  const { cycles } = plan[step]!;
  if (cue + 1 < cycles[cycle]!.length) return cueFrom(plan, state, { step, cycle, cue: cue + 1 }, since);
  if (cycle + 1 < cycles.length) return cueFrom(plan, state, { step, cycle: cycle + 1, cue: 0 }, since);
  return nextStep(plan, { ...state, done: state.done.map((done, i) => done || i === step) }, since);
}

function tick(plan: readonly Step[], state: WarmUp, now: number): WarmUp {
  const cue = cueOf(plan, state);
  const end = Math.max(state.since + cue.ms, cue.kind === 'listen' ? state.soundEnd : 0);
  if (now >= end) return nextCue(plan, state, Math.max(end, now - MAX_LAG_MS));
  const second = Math.floor((now - state.since) / 1000);
  const quiet = state.mic && cue.kind === 'sing' && !plan[state.step]!.soft && now - state.since >= QUIET_HINT_MS && !voiceHeard(state.samples);
  return second === state.second && quiet === state.quiet ? state : { ...state, second, quiet };
}

/** The state after an event, or the same object when nothing changed. */
export function stepWarmUp(plan: readonly Step[], state: WarmUp, event: WarmUpEvent): WarmUp {
  const { phase } = state;
  const running = phase === 'running';
  switch (event.type) {
    case 'start':
      return phase === 'waiting' || phase === 'paused'
        ? cueFrom(plan, { ...state, phase: 'running', mic: event.mic }, { step: state.step, cycle: state.cycle, cue: 0 }, event.now) : state;
    case 'sounding':
      return running && cueOf(plan, state).kind === 'listen' ? { ...state, soundEnd: event.until } : state;
    case 'tick':
      return running ? tick(plan, state, event.now) : state;
    case 'frame': {
      if (!running || cueOf(plan, state).kind !== 'sing' || event.sample.time < state.soundEnd + QUIET_AFTER_SOUND_MS) return state;
      const samples = [...state.samples, event.sample];
      return { ...state, samples, heard: state.heard || voiceHeard(samples) };
    }
    case 'skip':
      return running || phase === 'paused' ? nextStep(plan, state, event.now) : state;
    case 'pause':
      return running ? { ...state, phase: 'paused', samples: [], quiet: false } : state;
    case 'end':
      return phase === 'paused' ? ended(state) : state;
  }
}
