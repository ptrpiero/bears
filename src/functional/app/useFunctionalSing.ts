import { useReducer, useRef, useState } from 'react';
import { unlockAudio } from '../../audio/engine';
import { useMicFrames } from '../../app/useMicFrames';
import { afterAttempt, afterHelp, EMPTY_PROGRESS, MAX_POINTS, type RoundProgress } from '../../logic/points';
import type { Settings } from '../../logic/settings';
import type { DegreeId } from '../logic/degrees';
import { FUNCTIONAL_LEVELS, playableLevel, type FunctionalLevel } from '../logic/levels';
import { generateFunctionalQuestion, MAX_DEGREE_REPEATS, type FunctionalQuestion, type NoteRange } from '../logic/question';
import type { Sounding, TimelinePart } from '../logic/timeline';
import { functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE, type FunctionalRound } from './round';
import { useFunctionalPlayback } from './useFunctionalPlayback';
import type { FunctionalStore } from './useFunctionalStore';

/** Stars of the running sing exercise, in memory only (story #144 stores no sung round). */
export interface FunctionalSingTotals {
  /** Rounds finished: hit, or left after at least one attempt. */
  answered: number;
  /** Rounds hit. */
  correct: number;
  points: number;
  maxPoints: number;
}

const EMPTY_TOTALS: FunctionalSingTotals = { answered: 0, correct: 0, points: 0, maxPoints: 0 };

export interface FunctionalSing {
  /** The running round, or null when no sing exercise is running. */
  round: FunctionalRound | null;
  level: FunctionalLevel;
  /** The level's degrees: the keys of the degree row. */
  degrees: readonly DegreeId[];
  totals: FunctionalSingTotals;
  /** Attempts, hints and points of the running round. */
  progress: RoundProgress;
  playing: TimelinePart | null;
  sounding: Sounding | null;
  audioError: boolean;
  /** The exercise's microphone (`useMicFrames`): its status and `start`, for the record button. */
  mic: ReturnType<typeof useMicFrames>['mic'];
  registerFrameHandler: ReturnType<typeof useMicFrames>['registerFrameHandler'];
  /** Starts an exercise inside the Start tap: unlocks the audio and asks for the microphone. */
  start: () => void;
  /** A new round in a new key; a round left after an attempt without a hit counts with 0 stars. */
  next: () => void;
  /** Replays the cadence. */
  cadence: () => void;
  /** Plays the round's resolution (the answer: a hint until the round is hit). */
  resolution: () => void;
  /** A recording starts: playback stops. */
  recordStart: () => void;
  /** An evaluated attempt; the first hit finishes the round with its stars and, with `autoPlay`, plays the resolution. */
  attempt: (hit: boolean) => void;
  /** Leaves the exercise: stops the audio and the microphone. */
  home: () => void;
}

/**
 * The Degrees sing exercise (phase 4, story #144; musicologist §1.6): after the cadence the user sings the degree
 * asked. `App` renders `FunctionalSingExercise` while `round` is not null; the attempt itself (segmentation, octave-folded
 * evaluation, live meters) runs there, in the neutral `useSingAttempt`.
 *
 * - Questions: `generateFunctionalQuestion` with `singing` and the voice range `singRange` (App's `rangeForVoices` of the
 *   settings' voices, read at each round, so a change applies to the next one): a new key every round whose cadence's
 *   upper voices and target fit the voice, the level's degrees uniformly (no adaptive selection: sung rounds are not
 *   stored), at the chosen level (the store's, shared with Listen; no level offers in Sing yet).
 * - Start and Next play the cadence only with `autoPlay` on (the degree is never played before the answer); Cadence
 *   replays it, a recording stops it.
 * - Points (`logic/points.ts`, as in interval singing): 3 stars at the first attempt, 2 within three, 1 with a hint,
 *   else 0. The resolution reveals the answer: played before the hit it counts as a hint. At the first hit the round
 *   is over and, with `autoPlay` on, the resolution plays by itself (decision D10).
 * - Session totals in memory only: a round counts at its first hit, or with 0 stars when left (Next) after at least
 *   one attempt. Nothing is stored: no statistics, no recent log, no day streak (story #145 adds them).
 * - Microphone (`useMicFrames`, owned here): started only by `start`, synchronously inside the Start tap (the record
 *   tap may start it again after a refusal); stopped by `home`. `useMicPitch` stops it in the background and on
 *   unmount and discards a permission that arrives after a stop.
 */
export function useFunctionalSing({
  settings,
  store,
  singRange,
}: {
  settings: Settings;
  store: Pick<FunctionalStore, 'level'>;
  /** The voice range `{ low, high }` (MIDI) of the settings' voices, passed by App. */
  singRange: NoteRange;
}): FunctionalSing {
  const [{ round }, dispatch] = useReducer(functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE);
  const [totals, setTotals] = useState<FunctionalSingTotals>(EMPTY_TOTALS);
  // Keyed by round id, so a new round starts from EMPTY_PROGRESS without resetting it.
  const [progressOf, setProgressOf] = useState<{ id: number; value: RoundProgress }>({ id: -1, value: EMPTY_PROGRESS });
  const progress = round && progressOf.id === round.id ? progressOf.value : EMPTY_PROGRESS;
  const playback = useFunctionalPlayback();
  const { mic, registerFrameHandler } = useMicFrames();
  /** Degrees asked lately, oldest first: none more than `MAX_DEGREE_REPEATS` times in a row. */
  const recent = useRef<DegreeId[]>([]);
  const level = playableLevel(store.level);

  function begin(previous: FunctionalQuestion | null): void {
    const question = generateFunctionalQuestion({ level, previous, recent: recent.current, range: singRange, rng: Math.random, singing: true });
    recent.current = [...recent.current, question.degree].slice(-MAX_DEGREE_REPEATS);
    dispatch({ type: 'new', question });
    if (settings.autoPlay) void playback.playCadence(question, settings);
    else playback.stop();
  }

  function start(): void {
    void unlockAudio();
    // The permission is asked here, inside the Start tap; recording starts from the record button.
    void mic.start();
    recent.current = [];
    setTotals(EMPTY_TOTALS);
    begin(null);
  }

  function next(): void {
    if (progress.attempts > 0 && progress.points === null) {
      setTotals((prev) => ({ ...prev, answered: prev.answered + 1, maxPoints: prev.maxPoints + MAX_POINTS }));
    }
    begin(round?.question ?? null);
  }

  function attempt(hit: boolean): void {
    if (!round) return;
    const value = afterAttempt(progress, hit);
    setProgressOf({ id: round.id, value });
    if (progress.points !== null || value.points === null) return;
    const points = value.points;
    setTotals((prev) => ({ answered: prev.answered + 1, correct: prev.correct + 1, points: prev.points + points, maxPoints: prev.maxPoints + MAX_POINTS }));
    if (settings.autoPlay) void playback.playResolution(round.question, settings);
  }

  function resolution(): void {
    if (!round) return;
    setProgressOf({ id: round.id, value: afterHelp(progress) });
    void playback.playResolution(round.question, settings);
  }

  function home(): void {
    playback.stop();
    mic.stop();
    dispatch({ type: 'home' });
  }

  return {
    round,
    level,
    degrees: FUNCTIONAL_LEVELS[level].degrees,
    totals,
    progress,
    playing: playback.playing,
    sounding: playback.sounding,
    audioError: playback.audioError,
    mic,
    registerFrameHandler,
    start,
    next,
    cadence: () => {
      if (round) void playback.playCadence(round.question, settings);
    },
    resolution,
    recordStart: playback.stop,
    attempt,
    home,
  };
}
