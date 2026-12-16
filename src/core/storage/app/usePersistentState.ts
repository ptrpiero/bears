/** Loads and persists settings, interval history and adaptive scores separately, using the validated storage API. */
import { useCallback, useEffect, useState } from 'react';
import { decayScores, emptyScores, updateScore, type AdaptiveScores } from '../../intervals/logic/adaptive';
import type { LevelNumber } from '../../intervals/logic/levels';
import type { IntervalId } from '../../intervals/logic/intervals';
import type { Question } from '../../intervals/logic/question';
import { attemptFor, missFor, type RoundResult } from '../../intervals/logic/session';
import { emptyHistory, recordPitch, recordAttempt, type StatsHistory } from '../../intervals/logic/stats';
import { type Settings } from '../../settings/logic/settings';
import { loadAdaptive, loadSettings, loadStats, saveAdaptive, saveSettings, saveStats } from '../storage';

export interface PersistentState {
  settings: Settings;
  setSettings: (s: Settings) => void;
  history: StatsHistory;
  /** Adaptive learning: error score per practice + interval + direction, decayed on load. */
  adaptive: AdaptiveScores;
  /** Adds a finished round to the statistics and the adaptive scores. */
  recordResult: (question: Question, result: RoundResult, date: Date, level?: LevelNumber) => void;
  /** The statistics reset: clears the history and the adaptive scores, never the settings. */
  notePitch: (id: IntervalId, cents: number) => void;
  resetStats: () => void;
}

function useSaveOnChange<T>(value: T, loaded: T, save: (value: T) => boolean, onSaved: (saved: boolean) => void) {
  useEffect(() => {
    if (value !== loaded) onSaved(save(value));
  }, [value, loaded, save, onSaved]);
}

/**
 * Each key is saved only after its value has changed since load, so fallback defaults never
 * overwrite a future version on startup. Adaptive decay is part of the loaded baseline.
 * Pass a stable onSaved callback (useSaveNotice().checkSaved, shared with the functional store).
 */
export function usePersistentState(onSaved: (saved: boolean) => void): PersistentState {
  const [loadedSettings] = useState(loadSettings);
  const [settings, setSettings] = useState(loadedSettings);
  const [loadedHistory] = useState(loadStats);
  const [history, setHistory] = useState(loadedHistory);
  const [loadedAdaptive] = useState(() => decayScores(loadAdaptive(), new Date()));
  const [adaptive, setAdaptive] = useState(loadedAdaptive);

  useSaveOnChange(settings, loadedSettings, saveSettings, onSaved);
  useSaveOnChange(history, loadedHistory, saveStats, onSaved);
  useSaveOnChange(adaptive, loadedAdaptive, saveAdaptive, onSaved);

  const recordResult = useCallback((question: Question, result: RoundResult, date: Date, level?: LevelNumber) => {
    setHistory((prev) => recordAttempt(prev, attemptFor(question, result, date, level)));
    const chosen = result.practice === 'choose' ? result.chosen : undefined;
    setAdaptive((prev) => updateScore(prev, result.practice, question, missFor(result), date, chosen));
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
    notePitch: (id, cents) => setHistory(prev => recordPitch(prev, id, cents)),
    resetStats,
  };
}
