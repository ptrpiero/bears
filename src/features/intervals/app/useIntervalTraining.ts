import { useReducer, useRef, useState } from 'react';
import { playInterval, stopAll, unlockAudio } from '../../../core/audio/engine';
import { SHARE_WINDOW, type Item } from '../../../core/intervals/logic/adaptive';
import { afterQuestion, dueIntervals, scheduleConfusion, type Review } from '../logic/confusion';
import { sortIntervalIds, type IntervalId } from '../../../core/intervals/logic/intervals';
import { resolveIntervals } from '../../../core/intervals/logic/levels';
import { poolKey, questionPool } from '../../../core/intervals/logic/pool';
import { comparisonQuestion, generateQuestion, matchedPair, type Question, type Rng } from '../../../core/intervals/logic/question';
import type { Aid } from '../../../core/intervals/logic/score';
import { practiceTotals } from '../../../core/intervals/logic/stats';
import { isIntroRound } from '../../../shared/logic/intro';
import { addToSession, EMPTY_SESSION, type RoundResult, type SessionTotals } from '../../../core/intervals/logic/session';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import { addAnswer, addSkip, EMPTY_SET, isSetDone, PAIR_SET_SIZE, type IntervalPair, type PracticeSet } from '../logic/set';
import { INITIAL_ROUND_STATE, roundReducer, type RoundPurpose } from './round';
import { useLevelSuggestion } from './useLevelSuggestion';
import { useMicFrames } from '../../../core/singing/app/useMicFrames';
import type { PersistentState } from '../../../core/storage/app/usePersistentState';
import { usePlayback } from '../../../core/intervals/app/usePlayback';
import { useSingRound } from './useSingRound';

interface IntervalTrainingInputs extends Pick<PersistentState, 'settings' | 'setSettings' | 'history' | 'adaptive' | 'recordResult' | 'notePitch'> {
  onResultRecorded: (date: Date) => void;
  rng?: Rng;
}

/** A session with an end, in progress or, once `recap`, over. With `pair` it asks only those two intervals, unscored. */
interface SetState {
  /** How many questions it asks. */
  length: number;
  tally: PracticeSet;
  pair: IntervalPair | null;
  recap: boolean;
}

/** Owns an Intervals session. The caller persists results and coordinates navigation with the other domain. */
export function useIntervalTraining({
  settings, setSettings, history, adaptive, recordResult: persistResult, notePitch, onResultRecorded, rng,
}: IntervalTrainingInputs) {
  const [{ round, lastQuestion }, dispatch] = useReducer(roundReducer, INITIAL_ROUND_STATE);
  /** Last items asked (oldest first), so the same one is not asked too many times in a row. */
  const draws = useRef({ key: '', recent: [] as Item[], queue: [] as Review[], round: 0 });
  // Totals of the exercise session, in memory only.
  const [stats, setStats] = useState<SessionTotals>(EMPTY_SESSION);
  const answered = useRef(false);
  const [set, setSet] = useState<SetState | null>(null);
  const playback = usePlayback();
  const { mic, registerFrameHandler } = useMicFrames();

  /** A finished round: statistics, adaptive scores, day streak and session totals. */
  function recordResult(question: Question, result: RoundResult): void {
    const date = new Date();
    const level = result.practice === 'sing' ? settings.singLevel : settings.level;
    persistResult(question, result, date, level === 'custom' ? undefined : level);
    onResultRecorded(date);
    setStats((prev) => addToSession(prev, result));
  }

  const sing = useSingRound(round, settings, (question, points) => recordResult(question, { practice: 'sing', points }));
  const singing = settings.practice === 'sing';
  // The next level is offered only once the current round is over, never in the middle of it.
  const roundDone = round !== null && (singing ? sing.progress.points !== null : round.answer !== null);
  const { suggestion, dismiss: dismissSuggestion } = useLevelSuggestion({
    settings,
    history,
    roundDone: roundDone && round.purpose === 'scored',
  });
  const intervals = round?.purpose === 'pair' && set?.pair ? sortIntervalIds(set.pair) : resolveIntervals(settings.level, settings.customIntervals);

  const intro = isIntroRound(practiceTotals(history, 'choose').attempts, round?.purpose === 'scored' && round.answer !== null);

  function newQuestion(s: Settings, previousStart: number | null): Question {
    const key = poolKey(s) + '|' + (s.practice === 'sing' ? s.singLevel : s.level);
    const changedPool = key !== draws.current.key;
    if (previousStart === null || changedPool) draws.current = { key, recent: [], queue: [], round: 0 };
    const draw = draws.current;
    draw.round++;
    const question = generateQuestion({
      rng,
      due: dueIntervals(draw.queue, draw.round),
      ...questionPool(s),
      previousStart: changedPool ? null : previousStart,
      adaptive: { practice: s.practice, scores: adaptive, recent: draw.recent },
    });
    draw.recent = [...draw.recent, question].slice(1 - SHARE_WINDOW);
    draw.queue = afterQuestion(draw.queue, question, draw.round);
    return question;
  }

  /** Another go at two intervals, whichever comes: the level's directions, a root other than the last. */
  function pairQuestion(s: Settings, pair: IntervalPair): Question {
    const { mode, directions } = questionPool(s);
    return generateQuestion({ intervals: pair, mode, directions, previousStart: round?.question.startMidi ?? null, rng });
  }

  /** Opens a round: it plays at once, or waits for the play button with autoPlay off (no audio over the screen reader's speech). */
  function open(question: Question, s: Settings, purpose: RoundPurpose): void {
    answered.current = false;
    dispatch({ type: 'new', question, played: s.autoPlay, purpose });
    if (s.autoPlay) playback.playOpening(question, s);
    else if (round) playback.stop();
  }

  /** `previousStart`: the start note of the question before, when the practice goes on and its pending reviews stay. */
  function begin(s: Settings, next: SetState | null, previousStart: number | null = null): void {
    void unlockAudio();
    // Mic permission is asked here (user gesture); recording starts from the mic button.
    if (s.practice === 'sing') void mic.start();
    setStats(EMPTY_SESSION);
    setSet(next);
    if (next?.pair) open(pairQuestion(s, next.pair), s, 'pair');
    else open(newQuestion(s, previousStart), s, 'scored');
  }

  /** A session as long as the player chose; Sing goes on until they leave. */
  function start(): void {
    const length = singing ? 'endless' : settings.sessionLength;
    begin(settings, length === 'endless' ? null : { length, tally: EMPTY_SET, pair: null, recap: false });
  }

  /** `PAIR_SET_SIZE` listening questions on two intervals mixed up, unscored, that end with a recap. */
  function startPair(pair: IntervalPair): void {
    sing.leave();
    mic.stop();
    const listening: Settings = { ...settings, practice: 'choose' };
    if (singing) setSettings(listening);
    begin(listening, { length: PAIR_SET_SIZE, tally: EMPTY_SET, pair, recap: false });
  }

  /**
   * From the recap: a scored session of the chosen length or, with none chosen (a pair opened from Stats), as long as
   * the set just played. An interval missed near the end of the last set still comes back.
   */
  function again(): void {
    if (!set) return;
    const length = settings.sessionLength === 'endless' ? set.length : settings.sessionLength;
    begin(settings, { length, tally: EMPTY_SET, pair: null, recap: false }, round?.question.startMidi ?? null);
  }

  /** Without a usable microphone: the same session goes on by ear. */
  function listenInstead(): void {
    sing.leave();
    mic.stop();
    const listening: Settings = { ...settings, practice: 'choose' };
    setSettings(listening);
    begin(listening, null);
  }

  /** Another go after a miss, on a new root: one of the two intervals mixed up. It counts for nothing. */
  function retry(): void {
    if (!round?.answer || round.answer === round.question.intervalId) return;
    const { intervalId, direction, startMidi } = round.question;
    open(generateQuestion({ intervals: [intervalId, round.answer], mode: direction, previousStart: startMidi, rng }), settings, 'retry');
  }

  /** The interval chosen, then the one asked, from the same root. */
  function comparePair(): void {
    if (round?.answer) playback.playPair(matchedPair(round.question, round.answer, round.question.intervalId), settings);
  }

  function replay(): void {
    if (!round) return;
    dispatch({ type: 'played' });
    playback.playOpening(round.question, settings);
  }

  function aid(kind: Aid): void {
    if (!round) return;
    sing.help();
    if (kind === 'scale' || kind === 'target') playback.play(round.question, settings, kind);
  }

  /** The sung note and right after it the right one: it reveals the answer, so it counts as a hint. */
  function compare(sungMidi: number): void {
    if (!round) return;
    sing.help();
    playback.playCompare(sungMidi, round.question, settings);
  }

  /** `skipping`: false when a level offer puts another question in place of the one on screen, answered or not. */
  function next(s: Settings = settings, skipping = true): void {
    sing.leave();
    if (set && round) {
      // A question left unanswered is a skip; a retry is an extra and never moves the set on.
      const tally = skipping && round.purpose !== 'retry' && !answered.current ? addSkip(set.tally) : set.tally;
      const recap = isSetDone(tally, set.length);
      setSet({ ...set, tally, recap });
      if (recap) {
        playback.stop();
        return;
      }
      if (set.pair) {
        open(pairQuestion(s, set.pair), s, 'pair');
        return;
      }
    }
    open(newQuestion(s, round?.question.startMidi ?? null), s, 'scored');
  }

  function answer(id: IntervalId): void {
    if (!round) return;
    if (round.answer) {
      playback.play(comparisonQuestion(round.question, id), settings, 'comparison');
      return;
    }
    // Multiple UI events can reach the same committed round before React publishes its answer.
    if (answered.current) return;
    answered.current = true;
    const correct = id === round.question.intervalId;
    dispatch({ type: 'answer', answer: id });
    if (set && round.purpose !== 'retry') setSet({ ...set, tally: addAnswer(set.tally, round.question.intervalId, id) });
    if (round.purpose === 'scored') recordResult(round.question, { practice: 'choose', correct, chosen: id });
    if (!correct && round.purpose === 'scored') {
      const draw = draws.current;
      draw.queue = scheduleConfusion(draw.queue, round.question, id, draw.round);
    }
    if (!correct && settings.autoPlay) playback.play(round.question, settings, 'comparison');
  }

  function updateSettings(patch: Partial<Settings>): void {
    const next = { ...settings, ...(patch.voices ? { measuredRange: null } : {}), ...patch };
    setSettings(next);
    if (next.practice !== 'sing') mic.stop();
    if (round?.purpose === 'scored' && !set?.recap && poolKey(next) !== poolKey(settings)) {
      // A new question from the new pool; it does not play while the sheet is open.
      sing.leave();
      playback.stop();
      answered.current = false;
      dispatch({ type: 'new', question: newQuestion(next, round.question.startMidi), played: false });
    }
  }

  function acceptSuggestion(): void {
    if (suggestion === null) return;
    const nextSettings = singing ? { ...settings, singLevel: suggestion.level } : { ...settings, level: suggestion.level };
    setSettings(nextSettings);
    next(nextSettings, false);
  }

  function home(): void {
    sing.leave();
    playback.stop();
    mic.stop();
    setSet(null);
    dispatch({ type: 'home' });
  }

  function attempt(hit: boolean, result: { errorCents: number }): void {
    if (!round) return;
    notePitch(round.question.intervalId, result.errorCents);
    sing.attempt(hit);
  }

  /** Playback from the Piano chip uses the same scheduler and reports when the sound ends. */
  async function replayLast(): Promise<number | undefined> {
    if (!lastQuestion) return;
    void unlockAudio();
    const { startMidi, endMidi, direction } = lastQuestion;
    const { total, startsInMs } = await playInterval(startMidi, endMidi, direction, playOptions(settings));
    return total > 0 ? total * 1000 + startsInMs : undefined;
  }

  function clearReviewQueue(): void {
    draws.current.queue = [];
  }

  return {
    round, lastQuestion, stats, set, intro, startPair, again, listenInstead, retry, comparePair, playback, sing, mic, registerFrameHandler, singing, intervals, suggestion,
    start, replay, aid, compare, next, answer, updateSettings, acceptSuggestion, dismissSuggestion, home,
    attempt, replayLast, stopReplay: stopAll, clearReviewQueue,
  };
}
