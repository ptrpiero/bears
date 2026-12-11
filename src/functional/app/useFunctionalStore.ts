import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Practice } from '../../logic/settings';
import {
  functionalPracticeDays,
  hasProgress,
  practiceOf,
  recordAnswer as recordAnswerIn,
  resetProgress as resetProgressOf,
  setLevel as setLevelOf,
  setMelody as setMelodyOf,
  setPractice as setPracticeOf,
  type FunctionalData,
} from '../logic/data';
import type { Position } from '../logic/degrees';
import type { Answer } from '../logic/stats';
import { loadFunctional, saveFunctional } from '../storage';

export interface FunctionalStore {
  data: FunctionalData;
  /** The chosen level: a preference kept by the reset. */
  level: number;
  setLevel: (level: number) => void;
  /** The chosen practice of the Degrees page (`choose` or `sing`): a preference kept by the reset. */
  practice: Practice;
  setPractice: (practice: Practice) => void;
  /** The chosen melody level (1–3, `M1`–`M3`), or null for single degrees: a preference kept by the reset. */
  melody: number | null;
  setMelody: (melody: number | null) => void;
  /** Adds an answer given on `date` at `level` (its question note in `position`) to the history and the recent log. */
  recordAnswer: (answer: Answer, date: Date, level: number, position: Position) => void;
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
  // The loaded object stays as the baseline: nothing is written until the data changes, so an unknown or
  // future version (loaded as empty) is never overwritten and users who never use Degrees get no key.
  const [loaded] = useState<FunctionalData>(loadFunctional);
  const [data, setData] = useState<FunctionalData>(loaded);

  useEffect(() => {
    if (data !== loaded) onSaved(saveFunctional(data));
  }, [data, loaded, onSaved]);

  const setLevel = useCallback((level: number) => setData((prev) => setLevelOf(prev, level)), []);
  const setPractice = useCallback((practice: Practice) => setData((prev) => setPracticeOf(prev, practice)), []);
  const setMelody = useCallback((melody: number | null) => setData((prev) => setMelodyOf(prev, melody)), []);
  const recordAnswer = useCallback(
    (answer: Answer, date: Date, level: number, position: Position) => setData((prev) => recordAnswerIn(prev, answer, date, level, position)),
    [],
  );
  const resetProgress = useCallback(() => setData(resetProgressOf), []);
  const practiceDays = useMemo(() => functionalPracticeDays(data), [data]);
  const progress = useMemo(() => hasProgress(data), [data]);

  return { data, level: data.level, setLevel, practice: practiceOf(data), setPractice, melody: data.melody ?? null, setMelody, recordAnswer, resetProgress, practiceDays, hasProgress: progress };
}
