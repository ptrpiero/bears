import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Practice } from '../../../core/settings/logic/settings';
import {
  functionalPracticeDays,
  hasProgress,
  practiceOf,
  recordAnswer as recordAnswerIn,
  recordRound as recordRoundIn,
  recordSung as recordSungIn,
  resetProgress as resetProgressOf,
  setLevel as setLevelOf,
  setChord as setChordOf,
  setCustom as setCustomOf,
  setMelody as setMelodyOf,
  setPractice as setPracticeOf,
  type CustomSet,
  type FunctionalData,
} from '../logic/data';
import type { DegreeId, Position } from '../logic/degrees';
import type { Answer, RoundResult } from '../logic/stats';
import type { SungResult } from '../logic/sung';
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
  /** Chooses single degrees (`null`) or a melody level, leaving the chords. */
  setMelody: (melody: number | null) => void;
  /** The chosen chord level (1–5, `C1`–`C5`), or null: a preference kept by the reset. */
  chord: number | null;
  /** Chooses the chords at a chord level, leaving the melodies. */
  setChord: (chord: number) => void;
  /** The custom degree set (#139, D33) and whether it is the level asked, or null: none chosen yet. A preference kept by the reset. */
  custom: CustomSet | null;
  /** Chooses the custom set with these degrees (at least `MIN_CUSTOM_DEGREES`) as the level asked. A numbered `setLevel` switches it off. */
  setCustom: (degrees: readonly DegreeId[]) => void;
  /** Adds an answer given on `date` at `level` (none on a custom set; its question note in `position`) to the history and the recent log; a chord to the history only (D30). */
  recordAnswer: (answer: Answer, date: Date, level: number | undefined, position?: Position) => void;
  /** Adds a round answered on `date` (a degree, a whole melody or a chord, counted once) to the per-round results, next to the per-answer history (review #09). */
  recordRound: (round: RoundResult, date: Date) => void;
  /** Adds a sung round (the degree asked in `mode`, its stars) sung on `date` at `level` (none on a custom set) to the sung results. */
  recordSung: (round: SungResult, date: Date, level: number | undefined) => void;
  /** Clears the history, the recent log and the sung results, keeps the level, the custom set and the practice. */
  resetProgress: () => void;
  /** How many resets this session has seen (in memory): a running sing round started before one stores nothing. */
  resets: number;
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
  const setChord = useCallback((chord: number) => setData((prev) => setChordOf(prev, chord)), []);
  const setCustom = useCallback((degrees: readonly DegreeId[]) => setData((prev) => setCustomOf(prev, degrees)), []);
  const recordAnswer = useCallback(
    (answer: Answer, date: Date, level: number | undefined, position?: Position) => setData((prev) => recordAnswerIn(prev, answer, date, level, position)),
    [],
  );
  const recordRound = useCallback((round: RoundResult, date: Date) => setData((prev) => recordRoundIn(prev, round, date)), []);
  const recordSung = useCallback(
    (round: SungResult, date: Date, level: number | undefined) => setData((prev) => recordSungIn(prev, round, date, level)),
    [],
  );
  const [resets, setResets] = useState(0);
  const resetProgress = useCallback(() => {
    setData(resetProgressOf);
    setResets((n) => n + 1);
  }, []);
  const practiceDays = useMemo(() => functionalPracticeDays(data), [data]);
  const progress = useMemo(() => hasProgress(data), [data]);

  return {
    data,
    level: data.level,
    setLevel,
    practice: practiceOf(data),
    setPractice,
    melody: data.melody ?? null,
    setMelody,
    chord: data.chord ?? null,
    setChord,
    custom: data.custom ?? null,
    setCustom,
    recordAnswer,
    recordRound,
    recordSung,
    resetProgress,
    resets,
    practiceDays,
    hasProgress: progress,
  };
}
