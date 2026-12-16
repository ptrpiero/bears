/** Tracks hints and attempts for the current round ID. Leaving a round with an unscored attempt records zero points. */
import { useState } from 'react';
import type { Round } from './round';
import type { Question } from '../../../core/intervals/logic/question';
import {
  afterAttempt,
  afterHelp,
  EMPTY_PROGRESS,
  type Points,
  type RoundProgress,
} from '../../../core/intervals/logic/score';
import type { Settings } from '../../../core/settings/logic/settings';

export interface SingRound {
  /** Attempts, hints and points of the running round. */
  progress: RoundProgress;
  /** Record an attempted round left without a hit as zero points. */
  leave: () => void;
  /** An evaluated attempt; the first hit finishes the round with its points. */
  attempt: (hit: boolean) => void;
  /** A hint was used (also "compare", which reveals the answer). */
  help: () => void;
}

/**
 * Progress of the running sing round. `onFinish` records a finished round
 * (statistics, adaptive scores, session totals).
 */
export function useSingRound(
  round: Round | null,
  settings: Settings,
  onFinish: (question: Question, points: Points) => void,
): SingRound {
  // Keyed by round id, so a new round starts from EMPTY_PROGRESS without resetting it.
  const [progress, setProgress] = useState<{ id: number; value: RoundProgress }>({ id: -1, value: EMPTY_PROGRESS });
  const roundProgress = round && progress.id === round.id ? progress.value : EMPTY_PROGRESS;

  function finish(points: Points): void {
    if (round) onFinish(round.question, points);
  }

  // A round left after at least one attempt and no hit is recorded with 0 points; one left without
  // attempts is not recorded at all.
  function leave(): void {
    if (round && settings.practice === 'sing' && roundProgress.attempts > 0 && roundProgress.points === null) {
      finish(0);
    }
  }

  function attempt(hit: boolean): void {
    if (!round) return;
    const next = afterAttempt(roundProgress, hit);
    setProgress({ id: round.id, value: next });
    if (roundProgress.points === null && next.points !== null) finish(next.points);
  }

  function help(): void {
    if (!round) return;
    setProgress({ id: round.id, value: afterHelp(roundProgress) });
  }

  return {
    progress: roundProgress,
    leave,
    attempt,
    help,
  };
}
