import { useCallback, useEffect, useState } from 'react';
import { decayScores, emptyScores, updateScore, type AdaptiveScores } from '../logic/adaptive';
import type { Question } from '../logic/question';
import { attemptFor, missFor, type RoundResult } from '../logic/session';
import { emptyHistory, recordAttempt, type StatsHistory } from '../logic/stats';
import { type Settings } from '../logic/settings';
import { loadAdaptive, loadSettings, loadStats, saveAdaptive, saveSettings, saveStats } from '../storage';

export interface PersistentState {
  settings: Settings;
  setSettings: (s: Settings) => void;
  history: StatsHistory;
  /** Adaptive learning: error score per practice + interval + direction, decayed on load. */
  adaptive: AdaptiveScores;
  /** Adds a finished round to the statistics and the adaptive scores. */
  recordResult: (question: Question, result: RoundResult, date: Date) => void;
  /** The statistics reset: clears the history and the adaptive scores, never the settings. */
  resetStats: () => void;
}

/**
 * Settings, statistics and adaptive scores: loaded once, saved on every change. The result of each save
 * goes to `onSaved` (`useSaveNotice().checkSaved`, shared with the functional store). Pass a stable function.
 */
export function usePersistentState(onSaved: (saved: boolean) => void): PersistentState {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [history, setHistory] = useState<StatsHistory>(loadStats);
  const [adaptive, setAdaptive] = useState<AdaptiveScores>(() => decayScores(loadAdaptive(), new Date()));

  useEffect(() => {
    onSaved(saveSettings(settings));
  }, [settings, onSaved]);

  useEffect(() => {
    onSaved(saveStats(history));
  }, [history, onSaved]);

  useEffect(() => {
    onSaved(saveAdaptive(adaptive));
  }, [adaptive, onSaved]);

  const recordResult = useCallback((question: Question, result: RoundResult, date: Date) => {
    setHistory((prev) => recordAttempt(prev, attemptFor(question, result, date)));
    setAdaptive((prev) => updateScore(prev, result.practice, question, missFor(result), date));
  }, []);

  const resetStats = useCallback(() => {
    setHistory(emptyHistory());
    setAdaptive(emptyScores(Date.now()));
  }, []);

  return {
    settings,
    setSettings,
    history,
    adaptive,
    recordResult,
    resetStats,
  };
}
