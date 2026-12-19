import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FrameHandler } from '../../audio/useMicPitch';
import {
  evaluateAttempt,
  frequencyToSample,
  isAttemptOver,
  NO_VOICE_HINT_MS,
  QUIET_AFTER_START_MS,
  segmentNotes,
  type AttemptResult,
  type JudgeOptions,
  type Sample,
} from '../logic/attempt';
import type { MicStatus } from '../logic/mic';

/** A frame of the attempt being recorded, with every sample collected so far (this frame's included). */
export type AttemptFrameHandler = (...args: [...Parameters<FrameHandler>, samples: readonly Sample[]]) => void;

interface Outcome {
  /** The round it belongs to. */
  id: number;
  /** null: no note detected. */
  result: AttemptResult | null;
}

export interface SingAttempt {
  /** An attempt of the current round is being recorded. */
  recording: boolean;
  /** The last attempt of the current round ended and its outcome is shown (`result` null: no voice). */
  finished: boolean;
  result: AttemptResult | null;
  /** Recording for NO_VOICE_HINT_MS without any note: the microphone may hear nothing. */
  noVoice: boolean;
  /** Starts an attempt (and the microphone if needed), or ends the one being recorded. */
  toggle: () => Promise<void>;
  /** Hides the outcome of the last attempt (e.g. the live guide takes its place). */
  clearResult: () => void;
  /** To register with `useFrameHandler`: feeds the attempt being recorded. */
  handleFrame: FrameHandler;
}

/**
 * The attempt state machine of a singing round. An attempt starts on `toggle()` (the record tap),
 * ignores the microphone for QUIET_AFTER_START_MS and collects samples until a held note, silence,
 * the overall limit (`isAttemptOver`) or a second tap. It then evaluates the last stable note. An
 * attempt without any note costs nothing, nor does one dropped because the microphone stopped.
 * Samples live in refs: no render per audio frame. Neutral: it knows a round only by its id and target
 * note, so both singing exercises (intervals and degrees) use it.
 */
export function useSingAttempt({
  roundId,
  targetMidi,
  tolerance,
  judgeOptions,
  mic,
  onRecordStart,
  onAttempt,
  onFrame,
  onReset,
}: {
  /** Identifies the round: an outcome or a recording of another round is not shown. */
  roundId: number;
  /** The note to sing (MIDI). */
  targetMidi: number;
  tolerance: number;
  judgeOptions?: JudgeOptions;
  mic: { status: MicStatus; start: () => Promise<boolean> };
  /** Recording starts: playback must be stopped. */
  onRecordStart: () => void;
  /** Outcome of an attempt in which at least one note was heard. */
  onAttempt: (hit: boolean, result: AttemptResult) => void;
  /** Every frame that is part of the attempt, with the samples so far (live meters). */
  onFrame: AttemptFrameHandler;
  /** An attempt started or was dropped: the live meters go back to rest. */
  onReset: () => void;
}): SingAttempt {
  const [recordingId, setRecordingId] = useState(-1);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [quietId, setQuietId] = useState(-1);
  const recordingRef = useRef(-1);
  const roundRef = useRef<number | null>(roundId);
  useLayoutEffect(() => {
    roundRef.current = roundId;
    return () => { roundRef.current = null; };
  }, [roundId]);
  const samples = useRef<Sample[]>([]);
  const quietUntil = useRef(0);
  const reset = useRef(onReset);
  useEffect(() => {
    reset.current = onReset;
  });

  const recording = recordingId === roundId;
  const current = outcome?.id === roundId ? outcome : null;

  function finish(items: readonly Sample[]): void {
    if (recordingRef.current !== roundId) return;
    recordingRef.current = -1;
    const evaluated = evaluateAttempt(items, targetMidi, tolerance, judgeOptions);
    setRecordingId(-1);
    setOutcome({ id: roundId, result: evaluated });
    // The result replaces the recording meters. Keep their final frame until then.
    // Without a voice there is nothing to evaluate: the attempt does not count.
    if (evaluated) onAttempt(evaluated.hit, evaluated);
  }

  const handleFrame: FrameHandler = (pitch, time, level) => {
    if (recordingRef.current !== roundId || time < quietUntil.current) return;
    const items = samples.current;
    items.push(frequencyToSample(time, pitch ? pitch.frequency : null));
    onFrame(pitch, time, level, items);
    const first = items[0];
    if (first && time - first.time >= NO_VOICE_HINT_MS && quietId !== roundId && segmentNotes(items).length === 0) {
      setQuietId(roundId);
    }
    if (isAttemptOver(items, time)) finish(items);
  };

  // A round change or a stopped microphone drops the attempt without scoring it.
  const micStatus = mic.status;
  useEffect(() => {
    if (recordingRef.current === -1 || (micStatus === 'listening' && recordingRef.current === roundId)) return;
    recordingRef.current = -1;
    samples.current = [];
    setRecordingId(-1);
    reset.current();
  }, [micStatus, roundId]);

  async function toggle(): Promise<void> {
    if (recording) {
      finish(samples.current);
      return;
    }
    const forRound = roundId;
    if (mic.status !== 'listening' && !(await mic.start())) return;
    if (roundRef.current !== forRound || recordingRef.current === forRound) return;
    onRecordStart();
    samples.current = [];
    quietUntil.current = performance.now() + QUIET_AFTER_START_MS;
    recordingRef.current = roundId;
    onReset();
    setRecordingId(roundId);
    setQuietId(-1);
    setOutcome(null);
    navigator.vibrate?.(25);
  }

  return {
    recording,
    finished: current !== null,
    result: current?.result ?? null,
    noVoice: recording && quietId === roundId,
    toggle,
    clearResult: () => setOutcome(null),
    handleFrame,
  };
}
