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
  /** A save failed (storage full or blocked) and the notice has not been dismissed yet. */
  saveNoticeShown: boolean;
  dismissSaveNotice: () => void;
  /** Adds a finished round to the statistics and the adaptive scores. */
  recordResult: (question: Question, result: RoundResult, date: Date) => void;
  /** The statistics reset: clears the history and the adaptive scores, never the settings. */
  resetStats: () => void;
}

/** Settings, statistics and adaptive scores: loaded once, saved on every change. */
export function usePersistentState(): PersistentState {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [history, setHistory] = useState<StatsHistory>(loadStats);
  const [adaptive, setAdaptive] = useState<AdaptiveScores>(() => decayScores(loadAdaptive(), new Date()));

  // Saving fails when the storage is full or blocked: a discreet notice, once per session. The result
  // comes from an external system (localStorage), so it is reported after the effect, not inside it.
  const [saveNotice, setSaveNotice] = useState<'none' | 'shown' | 'dismissed'>('none');
  const checkSaved = useCallback((saved: boolean) => {
    if (!saved) queueMicrotask(() => setSaveNotice((n) => (n === 'none' ? 'shown' : n)));
  }, []);

  useEffect(() => {
    checkSaved(saveSettings(settings));
  }, [settings, checkSaved]);

  useEffect(() => {
    checkSaved(saveStats(history));
  }, [history, checkSaved]);

  useEffect(() => {
    checkSaved(saveAdaptive(adaptive));
  }, [adaptive, checkSaved]);

  const recordResult = useCallback((question: Question, result: RoundResult, date: Date) => {
    setHistory((prev) => recordAttempt(prev, attemptFor(question, result, date)));
    setAdaptive((prev) => updateScore(prev, result.practice, question, missFor(result), date));
  }, []);

  const resetStats = useCallback(() => {
    setHistory(emptyHistory());
    setAdaptive(emptyScores(Date.now()));
  }, []);

  const dismissSaveNotice = useCallback(() => setSaveNotice('dismissed'), []);

  return {
    settings,
    setSettings,
    history,
    adaptive,
    saveNoticeShown: saveNotice === 'shown',
    dismissSaveNotice,
    recordResult,
    resetStats,
  };
}
