import type { Settings } from '../storage';
import type { IntervalId } from './intervals';
import { resolveIntervals, singPool } from './levels';
import { modeForPractice, poolDirections, type Direction, type Mode } from './modes';
import type { SingSession } from './score';
import { rangeForVoices, type NoteRange } from './voices';

/**
 * The questions the current settings can ask: intervals, playback mode, in mixed mode the directions
 * and, in singing, the range of the notes.
 */
export interface QuestionPool {
  intervals: IntervalId[];
  mode: Mode;
  directions?: readonly Direction[];
  /** Singing only: the range of the selected voices. Listening uses the generic limits of `question.ts`. */
  range?: NoteRange;
}

/** Descending singing unlocked in the session, for the current sing level. */
export function unlockedFor(session: SingSession, s: Settings): boolean {
  return session.level === s.singLevel && session.descendingUnlocked;
}

/**
 * The pool of the current practice (listening: level and mode; singing: `singPool` and the range of
 * the voices). The voices never affect listening: their chips are shown only in singing.
 */
export function questionPool(s: Settings, session: SingSession): QuestionPool {
  if (s.practice === 'sing') {
    const pool = singPool(s.singLevel, s.singCustomIntervals, s.mode, unlockedFor(session, s));
    return { ...pool, range: rangeForVoices(s.voices) };
  }
  return { intervals: resolveIntervals(s.level, s.customIntervals), mode: modeForPractice(s.mode, false) };
}

/** The directions the current pool asks (mastery needs each of them). */
export function questionDirections(s: Settings, session: SingSession): readonly Direction[] {
  const pool = questionPool(s, session);
  return poolDirections(pool.mode, pool.directions);
}

/**
 * Identifies the question pool: when it changes, the running round gets a new question from the new
 * pool and the previous-start de-duplication starts again. In singing the voices count too (they set
 * the range of the notes).
 */
export function poolKey(s: Settings, session: SingSession): string {
  if (s.practice === 'sing') {
    const pool = singPool(s.singLevel, s.singCustomIntervals, s.mode, unlockedFor(session, s));
    return `sing|${pool.mode}|${pool.directions.join(',')}|${s.voices.join('')}|${pool.intervals.join(',')}`;
  }
  return `choose|${modeForPractice(s.mode, false)}|${resolveIntervals(s.level, s.customIntervals).join(',')}`;
}
