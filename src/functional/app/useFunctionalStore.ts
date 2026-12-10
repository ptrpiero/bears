import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  functionalPracticeDays,
  hasProgress,
  recordAnswer as recordAnswerIn,
  resetProgress as resetProgressOf,
  setLevel as setLevelOf,
  type FunctionalData,
} from '../logic/data';
import type { Answer } from '../logic/stats';
import { loadFunctional, saveFunctional } from '../storage';

export interface FunctionalStore {
  data: FunctionalData;
  /** The chosen level: a preference kept by the reset. */
  level: number;
  setLevel: (level: number) => void;
  /** Adds an answer given on `date` to the history and the recent log. */
  recordAnswer: (answer: Answer, date: Date) => void;
  /** Clears the history and the recent log, keeps the level. */
  resetProgress: () => void;
  /** Local days with at least one answer (for the day streak). */
  practiceDays: string[];
  /** Whether a reset would clear anything. */
  hasProgress: boolean;
}

/**
 * The functional data: loaded once, saved on every change. The result of each save goes to `onSaved`
 * (the shared `useSaveNotice().checkSaved`, so a failure shows `SaveNotice`). Pass a stable function.
 */
export function useFunctionalStore(onSaved: (saved: boolean) => void): FunctionalStore {
  const [data, setData] = useState<FunctionalData>(loadFunctional);

  useEffect(() => {
    onSaved(saveFunctional(data));
  }, [data, onSaved]);

  const setLevel = useCallback((level: number) => setData((prev) => setLevelOf(prev, level)), []);
  const recordAnswer = useCallback(
    (answer: Answer, date: Date) => setData((prev) => recordAnswerIn(prev, answer, date)),
    [],
  );
  const resetProgress = useCallback(() => setData(resetProgressOf), []);
  const practiceDays = useMemo(() => functionalPracticeDays(data), [data]);
  const progress = useMemo(() => hasProgress(data), [data]);

  return { data, level: data.level, setLevel, recordAnswer, resetProgress, practiceDays, hasProgress: progress };
}
