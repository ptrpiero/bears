import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { unlockAudio } from '../../audio/engine';
import { useMicFrames } from '../../app/useMicFrames';
import { afterAttempt, afterHelp, EMPTY_PROGRESS, MAX_POINTS, type Points, type RoundProgress } from '../../logic/points';
import type { Settings } from '../../logic/settings';
import type { DegreeId } from '../logic/degrees';
import { customSpec, playableLevel, specOf, type FunctionalLevel, type LevelRef } from '../logic/levels';
import { pickFunctionalSuggestion, type FunctionalSuggestion } from '../logic/mastery';
import { singLevelUpFor } from '../logic/sing';
import { generateFunctionalQuestion, MAX_DEGREE_REPEATS, type FunctionalQuestion, type NoteRange } from '../logic/question';
import type { Sounding, TimelinePart } from '../logic/timeline';
import { functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE, type FunctionalRound } from './round';
import { useFunctionalPlayback } from './useFunctionalPlayback';
import type { FunctionalStore } from './useFunctionalStore';

/** Stars of the running sing exercise (the session bar), in memory only. */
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
  /** Whether the degrees asked are the custom set (#139, D33) rather than the level's. */
  custom: boolean;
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
  /** Plays the tonic drone: a hint until the round is hit. Refused while recording (D28). */
  drone: () => void;
  /** The next level, offered once the round is hit when the level is mastered in Sing; else null. */
  suggestion: FunctionalSuggestion | null;
  /** Accepts the suggestion: chooses its level (shared with Listen) and starts a new round there. */
  acceptSuggestion: () => void;
  /** "Stay here": hides the offer for this level until the page is reloaded. */
  dismissSuggestion: () => void;
  /** A recording starts: playback stops, and the drone is refused until `recordEnd`. */
  recordStart: () => void;
  /** The recording ended (evaluated, without a voice, or dropped). Stable. */
  recordEnd: () => void;
  /** An evaluated attempt; the first hit finishes the round with its stars and, with `autoPlay`, plays the resolution. */
  attempt: (hit: boolean) => void;
  /** Leaves the exercise: stops the audio and the microphone; a round left after an attempt without a hit is recorded with 0 stars. */
  home: () => void;
}

/**
 * The Degrees sing exercise (phase 4, story #144; musicologist §1.6): after the cadence the user sings the degree
 * asked. `App` renders `FunctionalSingExercise` while `round` is not null; the attempt itself (segmentation, octave-folded
 * evaluation, live meters) runs there, in the neutral `useSingAttempt`.
 *
 * - Questions: `generateFunctionalQuestion` with `singing` and the voice range `singRange` (App's `rangeForVoices` of the
 *   settings' voices, read at each round, so a change applies to the next one): a new key every round whose cadence's
 *   upper voices and target fit the voice, the level's degrees uniformly (no adaptive selection in Sing), at the chosen
 *   level (the store's, shared with Listen).
 * - Start and Next play the cadence only with `autoPlay` on (the degree is never played before the answer); Cadence
 *   replays it, a recording stops it.
 * - Points (`logic/points.ts`, as in interval singing): 3 stars at the first attempt, 2 within three, 1 with a hint,
 *   else 0. Two hints (`afterHelp`): the resolution, which reveals the answer, and the tonic drone (story #145,
 *   musicologist §1.6: on request only, never the default context); played before the hit, either counts. At the first
 *   hit the round is over and, with `autoPlay` on, the resolution plays by itself (decision D10).
 * - Results (story #145): a round is recorded (`store.recordSung`: the stars per day and degree, the sung log, and
 *   through App's wrapper the day streak) at its first hit, or with 0 stars when left (Next or Home) after at least one
 *   attempt; a round left without attempts records nothing. The session bar's totals follow the same rule, in memory.
 * - A custom set (#139, D33), when active, is the level asked (`customSpec`); its rounds are stored without a level and
 *   no next level is offered.
 * - Level up (`singLevelUpFor`, over the sung log): once the round is hit and the level is mastered in Sing, the next
 *   level is offered; accepting sets the level, shared with Listen, and starts a round there; "Stay here" hides the
 *   offer for this level until reload. No level-down offer in Sing.
 * - Hints are refused while a recording runs (`recordStart` … `recordEnd`): the microphone would hear them (D28). A
 *   statistics reset (`store.resets`) voids the round running then: its result is no longer stored.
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
  store: Pick<FunctionalStore, 'level' | 'custom' | 'data' | 'recordSung' | 'setLevel' | 'resets'>;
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
  /** A recording is running: the drone, which the microphone would hear, is refused (D28). */
  const recording = useRef(false);
  /** The round running when the statistics were last reset: its result is no longer stored (it began before the reset). */
  const voided = useRef<number | null>(null);
  const roundId = round?.id ?? null;
  // Stable: the exercise calls it from an effect on its `recording` state only.
  const recordEnd = useCallback(() => {
    recording.current = false;
  }, []);
  const { resets } = store;
  const seenResets = useRef(resets);
  useEffect(() => {
    if (resets === seenResets.current) return;
    seenResets.current = resets;
    voided.current = roundId;
  }, [resets, roundId]);
  /** Levels whose offer the user declined in this session (in memory only: reset by a reload). */
  const [declined, setDeclined] = useState<ReadonlySet<number>>(() => new Set());
  const level = playableLevel(store.level);
  // An active custom set (#139, D33) is the level asked: its rounds are stored without a level and offer no next level.
  const customLevel = store.custom?.active ? customSpec(store.custom.degrees) : null;
  const levelRef: LevelRef = customLevel ?? level;
  const resolved = progress.points !== null;
  const up = customLevel !== null || declined.has(level) ? null : singLevelUpFor(store.data.sung?.recent ?? [], level);
  const suggestion = pickFunctionalSuggestion(null, up, resolved);

  function begin(previous: FunctionalQuestion | null, atLevel: LevelRef = levelRef): void {
    const question = generateFunctionalQuestion({ level: atLevel, previous, recent: recent.current, range: singRange, rng: Math.random, singing: true });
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

  /** A finished round: stored (with the day streak, through App) and added to the session totals. */
  function finish(question: FunctionalQuestion, points: Points, hit: boolean): void {
    if (round?.id !== voided.current) store.recordSung({ mode: question.mode, degree: question.degree, points }, new Date(), customLevel ? undefined : level);
    setTotals((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (hit ? 1 : 0),
      points: prev.points + points,
      maxPoints: prev.maxPoints + MAX_POINTS,
    }));
  }

  /** Leaving the round: after an attempt without a hit it counts with 0 stars. */
  function leave(): void {
    if (round && progress.attempts > 0 && !resolved) finish(round.question, 0, false);
  }

  function next(): void {
    leave();
    begin(round?.question ?? null);
  }

  function attempt(hit: boolean): void {
    if (!round) return;
    const value = afterAttempt(progress, hit);
    setProgressOf({ id: round.id, value });
    if (resolved || value.points === null) return;
    finish(round.question, value.points, true);
    if (settings.autoPlay) void playback.playResolution(round.question, settings);
  }

  /** A hint: before the hit it costs the round its higher stars (`afterHelp`). */
  function hint(play: (question: FunctionalQuestion) => void): void {
    if (!round || recording.current) return;
    setProgressOf({ id: round.id, value: afterHelp(progress) });
    play(round.question);
  }

  function acceptSuggestion(): void {
    if (!suggestion) return;
    store.setLevel(suggestion.level);
    begin(round?.question ?? null, playableLevel(suggestion.level));
  }

  function home(): void {
    leave();
    playback.stop();
    mic.stop();
    dispatch({ type: 'home' });
  }

  return {
    round,
    level,
    custom: customLevel !== null,
    degrees: specOf(levelRef).degrees,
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
    resolution: () => hint((question) => void playback.playResolution(question, settings)),
    drone: () => hint((question) => void playback.playDrone(question, settings)),
    suggestion,
    acceptSuggestion,
    dismissSuggestion: () => setDeclined((prev) => new Set(prev).add(level)),
    recordStart: () => {
      recording.current = true;
      playback.stop();
    },
    recordEnd,
    attempt,
    home,
  };
}
