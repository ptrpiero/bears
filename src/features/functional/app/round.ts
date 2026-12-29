import type { DegreeId } from '../../../core/music/logic/degrees';
import type { FunctionalQuestion } from '../logic/question';

/**
 * The running round of a functional (Degrees) exercise. Its own reducer, shaped like the interval domain's
 * `features/intervals/app/round.ts` but not shared with it (decision D18).
 *
 * A round is one `FunctionalQuestion` (key, cadence, note), fixed until Next: replays reuse it. `answer` takes the
 * first answer only (one answer per round; the keys then only compare, decision D8). `cadenceHeard` says whether the cadence has
 * sounded in this round, so the first Note tap plays it first (designer §6.2). It turns true once the engine has
 * scheduled the cadence, so after an audio error Note still plays the cadence first, and back to false when a stop
 * cuts the cadence before its end (the app going to the background, an answer).
 *
 * A melody round (#142) fills `entries` instead, one degree per `answer`, in order, and `undo` takes the last one back;
 * it is answered once every note has an entry and the answer is `submitted`: by the last entry itself or, when that one is
 * on `hold` (the `melodyCheck` setting), by a `submit` (the Check button). Nothing changes after that.
 *
 * A `retry` round (Try again after a miss) is practice only: it never reaches the statistics, the adaptive scores, the
 * streak, the session totals or the level offers.
 */
export interface FunctionalRound {
  /** Identifies the round: changes with every new question. */
  id: number;
  question: FunctionalQuestion;
  /** Another go after a miss, not scored. */
  retry: boolean;
  /** The answer of a single-degree round (null for a melody round). */
  answer: DegreeId | null;
  /** The degrees entered so far in a melody round, in order (empty for a single-degree round). */
  entries: readonly DegreeId[];
  /** A melody round's full strip was handed in. */
  submitted: boolean;
  cadenceHeard: boolean;
}

/** Whether the round is answered: its degree chosen, or its melody submitted. */
export function isAnswered({ question, answer, submitted }: FunctionalRound): boolean {
  return question.kind === 'melody' ? submitted : answer !== null;
}

export interface FunctionalRoundState {
  /** The running round, or null when no functional exercise is running. */
  round: FunctionalRound | null;
  /** Id of the latest round: every new round gets the next one. */
  lastId: number;
}

export type FunctionalRoundAction =
  /** A new round (its cadence not heard yet). */
  | { type: 'new'; question: FunctionalQuestion; retry?: boolean }
  /** The answer (only the first one counts); in a melody round, the next note's degree: the last one submits unless on `hold`. */
  | { type: 'answer'; answer: DegreeId; hold?: boolean }
  /** Hands in a melody round's full strip. */
  | { type: 'submit' }
  /** Takes back the last degree entered in an unanswered melody round. */
  | { type: 'undo' }
  /** The cadence of `question` has been scheduled by the engine (ignored once another round runs). */
  | { type: 'cadenceHeard'; question: FunctionalQuestion }
  /** The cadence was stopped before its end (Home, an answer, the app in the background): not heard after all. */
  | { type: 'cadenceCut' }
  /** The exercise is left. */
  | { type: 'home' };

export const INITIAL_FUNCTIONAL_ROUND_STATE: FunctionalRoundState = { round: null, lastId: 0 };

export function functionalRoundReducer(state: FunctionalRoundState, action: FunctionalRoundAction): FunctionalRoundState {
  const { round } = state;
  switch (action.type) {
    case 'new': {
      const id = state.lastId + 1;
      return { lastId: id, round: { id, question: action.question, retry: action.retry ?? false, answer: null, entries: [], submitted: false, cadenceHeard: false } };
    }
    case 'answer': {
      if (!round || isAnswered(round)) return state;
      if (round.question.kind !== 'melody') return { ...state, round: { ...round, answer: action.answer } };
      const { length } = round.question.melody;
      if (round.entries.length >= length) return state;
      const entries = [...round.entries, action.answer];
      return { ...state, round: { ...round, entries, submitted: !action.hold && entries.length === length } };
    }
    case 'submit':
      return round?.question.kind === 'melody' && round.entries.length === round.question.melody.length
        ? { ...state, round: { ...round, submitted: true } }
        : state;
    case 'undo':
      return round && round.entries.length > 0 && !isAnswered(round) ? { ...state, round: { ...round, entries: round.entries.slice(0, -1) } } : state;
    case 'cadenceHeard':
      return round && round.question === action.question && !round.cadenceHeard ? { ...state, round: { ...round, cadenceHeard: true } } : state;
    case 'cadenceCut':
      return round?.cadenceHeard ? { ...state, round: { ...round, cadenceHeard: false } } : state;
    case 'home':
      return { ...state, round: null };
  }
}
