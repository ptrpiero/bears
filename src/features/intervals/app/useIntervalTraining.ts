import { useReducer, useRef, useState } from 'react';
import { playInterval, stopAll, unlockAudio } from '../../../core/audio/engine';
import { SHARE_WINDOW, type Item } from '../../../core/intervals/logic/adaptive';
import { afterQuestion, dueIntervals, scheduleConfusion, type Review } from '../logic/confusion';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { resolveIntervals } from '../../../core/intervals/logic/levels';
import { poolKey, questionPool } from '../../../core/intervals/logic/pool';
import { comparisonQuestion, generateQuestion, type Question, type Rng } from '../../../core/intervals/logic/question';
import type { Aid } from '../../../core/intervals/logic/score';
import { addToSession, EMPTY_SESSION, type RoundResult, type SessionTotals } from '../../../core/intervals/logic/session';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import { INITIAL_ROUND_STATE, roundReducer } from './round';
import { useLevelSuggestion } from './useLevelSuggestion';
import { useMicFrames } from '../../../core/singing/app/useMicFrames';
import type { PersistentState } from '../../../core/storage/app/usePersistentState';
import { usePlayback } from '../../../core/intervals/app/usePlayback';
import { useSingRound } from './useSingRound';

interface IntervalTrainingInputs extends Pick<PersistentState, 'settings' | 'setSettings' | 'history' | 'adaptive' | 'recordResult' | 'notePitch'> {
  onResultRecorded: (date: Date) => void;
  rng?: Rng;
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
    roundDone,
  });
  const intervals = resolveIntervals(settings.level, settings.customIntervals);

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

  function start(): void {
    void unlockAudio();
    // Mic permission is asked here (user gesture); recording starts from the mic button.
    if (settings.practice === 'sing') void mic.start();
    const question = newQuestion(settings, null);
    setStats(EMPTY_SESSION);
    answered.current = false;
    dispatch({ type: 'new', question, played: settings.autoPlay });
    if (settings.autoPlay) playback.playOpening(question, settings);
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

  function next(s: Settings = settings): void {
    sing.leave();
    const question = newQuestion(s, round?.question.startMidi ?? null);
    // With autoPlay off the question waits for the play button (no audio over the screen reader's speech).
    answered.current = false;
    dispatch({ type: 'new', question, played: s.autoPlay });
    if (s.autoPlay) {
      playback.playOpening(question, s);
    } else {
      playback.stop();
    }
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
    recordResult(round.question, { practice: 'choose', correct, chosen: id });
    if (!correct) {
      const draw = draws.current;
      draw.queue = scheduleConfusion(draw.queue, round.question, id, draw.round);
    }
    if (!correct && settings.autoPlay) playback.play(round.question, settings, 'comparison');
  }

  function updateSettings(patch: Partial<Settings>): void {
    const next = { ...settings, ...(patch.voices ? { measuredRange: null } : {}), ...patch };
    setSettings(next);
    if (next.practice !== 'sing') mic.stop();
    if (round && poolKey(next) !== poolKey(settings)) {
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
    next(nextSettings);
  }

  function home(): void {
    sing.leave();
    playback.stop();
    mic.stop();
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
    round, lastQuestion, stats, playback, sing, mic, registerFrameHandler, singing, intervals, suggestion,
    start, replay, aid, compare, next, answer, updateSettings, acceptSuggestion, dismissSuggestion, home,
    attempt, replayLast, stopReplay: stopAll, clearReviewQueue,
  };
}
