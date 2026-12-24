import type { IntervalId } from '../../../core/intervals/logic/intervals';
import type { Question } from '../../../core/intervals/logic/question';

/**
 * Why a round is played: `scored` counts everywhere; `retry` (another go after a miss) and `pair` (a set on one pair)
 * are practice: they never reach the statistics, the adaptive scores or the level offers.
 */
export type RoundPurpose = 'scored' | 'retry' | 'pair';

/** The running round of an exercise (listening or singing). */
export interface Round {
  /** Identifies the question: changes with every new question. */
  id: number;
  question: Question;
  purpose: RoundPurpose;
  answer: IntervalId | null;
  /** false if the question was generated but not played yet. */
  played: boolean;
}

export interface RoundState {
  /** The running round, or null on the home screen. */
  round: Round | null;
  /** Id of the latest round: every new round gets the next one. */
  lastId: number;
  /** Last question of the latest exercise: the Piano page can replay it. */
  lastQuestion: Question | null;
}

export type RoundAction =
  /** A new round; `played: false` when the question waits for the play button. */
  | { type: 'new'; question: Question; played: boolean; purpose?: RoundPurpose }
  /** The listening answer (only the first one counts). */
  | { type: 'answer'; answer: IntervalId }
  /** The question was played (replay, or the first play with autoPlay off). */
  | { type: 'played' }
  /** Back to the home screen. */
  | { type: 'home' };

export const INITIAL_ROUND_STATE: RoundState = { round: null, lastId: 0, lastQuestion: null };

export function roundReducer(state: RoundState, action: RoundAction): RoundState {
  const { round } = state;
  switch (action.type) {
    case 'new': {
      const id = state.lastId + 1;
      return { ...state, lastId: id, round: { id, question: action.question, purpose: action.purpose ?? 'scored', answer: null, played: action.played } };
    }
    case 'answer':
      return round && !round.answer ? { ...state, round: { ...round, answer: action.answer } } : state;
    case 'played':
      return round ? { ...state, round: { ...round, played: true } } : state;
    case 'home':
      return { ...state, round: null, lastQuestion: round?.question ?? state.lastQuestion };
  }
}
