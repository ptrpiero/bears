/**
 * The flow of a Voice exercise, shared by all of them: Ready → Listen → Breathe in → Your turn → Result, three times, then
 * the ending. Paused, a turn goes back to Listen. A pure state machine: `step` gives the next state for an event, or the same object when nothing changed. It
 * reads no clock (every event carries its time) and knows no exercise: `TurnRules` say when a turn has reached its goal and
 * what was sung. `useExerciseFlow` drives it.
 */
import { END_SILENCE_MS, lastVoicedTime, MAX_ATTEMPT_MS, MAX_GAP_MS, MIN_NOTE_MS, NO_VOICE_HINT_MS, type Sample } from '../../../core/singing/logic/attempt';

/** Turns of an exercise, and of each go on from its last result (`more`). */
export const TURNS = 3;
/** The time to breathe in, from the end of the sound to the player's turn. */
export const BREATHE_MS = 2000;
/** The microphone is not trusted for this long after a sound: it may still hear it. */
export const QUIET_AFTER_SOUND_MS = 300;

export type Phase = 'ready' | 'listen' | 'breathe' | 'sing' | 'paused' | 'result' | 'ending';

/** The phases that go on by themselves, with the microphone open: the ones that can be paused. */
export const isRunning = (phase: Phase): boolean => phase === 'listen' || phase === 'breathe' || phase === 'sing';

/** What a try was worth. `V` is the exercise's own verdict, which picks the sentence. */
export type TurnResult<V> = { heard: false; landed: false } | { heard: true; landed: boolean; verdict: V };

export interface Flow<V> {
  phase: Phase;
  /** The turn on screen, from 0. */
  turn: number;
  /** Earlier tries at this turn. */
  tries: number;
  /** When the phase began (ms). */
  since: number;
  /** When the last sound ends (ms): infinite until it is known to play. */
  soundEnd: number;
  /** What was sung in this try. */
  samples: readonly Sample[];
  /** The result on screen. */
  result: TurnResult<V> | null;
  /** Per turn, whether any of its tries landed. */
  landed: readonly boolean[];
  /** Per turn, whether any of its tries was heard to its end. */
  sung: readonly boolean[];
  /** The voice was heard at some point, also in a try broken off: the day counts at the ending. */
  heard: boolean;
}

export type FlowEvent =
  /** Start, or Resume: the turn on screen from Listen, inside the tap. */
  | { type: 'start'; now: number }
  /** The notes of Listen are scheduled and end at `until`. */
  | { type: 'sounding'; until: number }
  | { type: 'tick'; now: number }
  | { type: 'frame'; sample: Sample }
  /** Try again, or Again: the same turn once more. */
  | { type: 'retry'; now: number }
  /** Next, or Skip: the following turn, or the ending after the last. */
  | { type: 'next'; now: number }
  /** From the last result: as many turns again, after the ones done. */
  | { type: 'more'; now: number }
  /** By the player, or because the sound or the microphone stopped: the try is dropped and costs nothing. */
  | { type: 'pause' }
  /** From the ending, a new exercise. */
  | { type: 'again' };

export interface TurnRules<V> {
  /** The goal is reached: the turn ends at once. */
  reached: (samples: readonly Sample[]) => boolean;
  /** Called only when a voice was heard. `flow` tells which turn it was. */
  judge: (samples: readonly Sample[], flow: Flow<V>) => { landed: boolean; verdict: V };
}

const NONE: readonly boolean[] = Array.from({ length: TURNS }, () => false);

export function initialFlow<V>(): Flow<V> {
  return { phase: 'ready', turn: 0, tries: 0, since: 0, soundEnd: 0, samples: [], result: null, landed: NONE, sung: NONE, heard: false };
}

/** Whether the turn on screen is the last: Next goes to the ending. */
export function isLastTurn<V>({ turn, landed }: Flow<V>): boolean {
  return turn + 1 >= landed.length;
}

/** Enough voice to be one: a click or a creak of the room is not. */
export function voiceHeard(samples: readonly Sample[]): boolean {
  let voiced = 0;
  let last: number | null = null;
  for (const { time, midi } of samples) {
    if (midi === null) continue;
    if (last !== null && time - last <= MAX_GAP_MS) voiced += time - last;
    if (voiced >= MIN_NOTE_MS) return true;
    last = time;
  }
  return false;
}

/**
 * The goal, the silence after a voice, no voice at all, or a turn that never ends. Up to the last frame, whatever the clock
 * says: silence is what frames without a voice say, and with no frames the microphone was interrupted.
 */
function turnOver<V>({ samples, since }: Flow<V>, rules: TurnRules<V>): boolean {
  const now = samples.at(-1)?.time;
  if (now === undefined) return false;
  const last = lastVoicedTime(samples);
  if (last === null) return now - since >= NO_VOICE_HINT_MS;
  if (now - samples.find((s) => s.midi !== null)!.time >= MAX_ATTEMPT_MS) return true;
  const silent = now - last >= END_SILENCE_MS;
  return voiceHeard(samples) ? silent || rules.reached(samples) : silent && now - since >= NO_VOICE_HINT_MS;
}

function withTurn(flags: readonly boolean[], turn: number, value: boolean): readonly boolean[] {
  return value && !flags[turn] ? flags.map((flag, i) => flag || i === turn) : flags;
}

function finishTry<V>(flow: Flow<V>, now: number, rules: TurnRules<V>): Flow<V> {
  const heard = voiceHeard(flow.samples);
  const result: TurnResult<V> = heard ? { heard, ...rules.judge(flow.samples, flow) } : { heard, landed: false };
  return {
    ...flow,
    phase: 'result',
    since: now,
    result,
    landed: withTurn(flow.landed, flow.turn, result.landed),
    sung: withTurn(flow.sung, flow.turn, heard),
  };
}

function listen<V>(flow: Flow<V>, now: number, at: Pick<Flow<V>, 'turn' | 'tries'>): Flow<V> {
  return { ...flow, ...at, phase: 'listen', since: now, soundEnd: Infinity, samples: [], result: null };
}

export function step<V>(flow: Flow<V>, event: FlowEvent, rules: TurnRules<V>): Flow<V> {
  const { phase, turn, tries } = flow;
  if (event.type === 'again') return phase === 'ending' ? initialFlow() : flow;
  if (event.type === 'start') return phase === 'ready' || phase === 'paused' ? listen(flow, event.now, { turn, tries }) : flow;
  if (phase === 'ready' || phase === 'paused' || phase === 'ending') return flow;
  switch (event.type) {
    case 'sounding':
      return phase === 'listen' ? { ...flow, soundEnd: event.until } : flow;
    case 'frame': {
      if (phase !== 'sing' || event.sample.time < flow.soundEnd + QUIET_AFTER_SOUND_MS) return flow;
      const samples = [...flow.samples, event.sample];
      return { ...flow, samples, heard: flow.heard || voiceHeard(samples) };
    }
    case 'tick': {
      const { now } = event;
      if (phase === 'listen' && now >= flow.soundEnd) return { ...flow, phase: 'breathe', since: now };
      if (phase === 'breathe' && now - flow.since >= BREATHE_MS) return { ...flow, phase: 'sing', since: now };
      return phase === 'sing' && turnOver(flow, rules) ? finishTry(flow, now, rules) : flow;
    }
    case 'retry':
      return phase === 'result' ? listen(flow, event.now, { turn, tries: tries + 1 }) : flow;
    case 'next':
      return isLastTurn(flow)
        ? { ...flow, phase: 'ending', since: event.now, samples: [], result: null }
        : listen(flow, event.now, { turn: turn + 1, tries: 0 });
    case 'more':
      return phase === 'result' && isLastTurn(flow)
        ? listen({ ...flow, landed: [...flow.landed, ...NONE], sung: [...flow.sung, ...NONE] }, event.now, { turn: turn + 1, tries: 0 })
        : flow;
    case 'pause':
      return isRunning(phase) ? { ...flow, phase: 'paused', samples: [] } : flow;
  }
}
