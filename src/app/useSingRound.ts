import { useState } from 'react';
import type { Round } from '../components/Exercise';
import { DESCENDING_UNLOCK_RUN } from '../logic/levels';
import type { Question } from '../logic/question';
import {
  afterAttempt,
  afterHelp,
  dismissStruggle,
  EMPTY_PROGRESS,
  newSingSession,
  recordSingRound,
  type Points,
  type RoundProgress,
  type SingSession,
} from '../logic/score';
import type { Settings } from '../storage';

export interface SingRound {
  /** The singing session: descending unlock and the lower-level suggestion. */
  session: SingSession;
  /** Attempts, hints and points of the running round. */
  progress: RoundProgress;
  /** A new exercise: a new session for the current sing level, returned to generate the first question. */
  restart: () => SingSession;
  /**
   * Leaving the round (Next, home, a new pool): a round tried but never right is recorded with 0
   * points; without attempts it does not count. Returns the session the next question is drawn from.
   */
  leave: () => SingSession;
  /** An evaluated attempt; the first hit finishes the round with its points. */
  attempt: (hit: boolean) => void;
  /** A hint was used (also "compare", which reveals the answer). */
  help: () => void;
  /** "Stay here" on the lower-level suggestion: the points of the last rounds are counted again. */
  dismissStruggle: () => void;
}

/**
 * Progress of the running sing round and of the session. `onFinish` records a finished round
 * (statistics, adaptive scores, session totals).
 */
export function useSingRound(
  round: Round | null,
  settings: Settings,
  onFinish: (question: Question, points: Points) => void,
): SingRound {
  const [session, setSession] = useState<SingSession>(() => newSingSession(settings.singLevel));
  // Keyed by round id, so a new round starts from EMPTY_PROGRESS without resetting it.
  const [progress, setProgress] = useState<{ id: number; value: RoundProgress }>({ id: -1, value: EMPTY_PROGRESS });
  const roundProgress = round && progress.id === round.id ? progress.value : EMPTY_PROGRESS;

  function restart(): SingSession {
    const next = newSingSession(settings.singLevel);
    setSession(next);
    return next;
  }

  /** Finishes the round with its points: history, session and descending unlock. */
  function finish(points: Points): SingSession {
    const next = recordSingRound(session, settings.singLevel, points, DESCENDING_UNLOCK_RUN);
    setSession(next);
    if (round) onFinish(round.question, points);
    return next;
  }

  // A round left after at least one attempt and no hit is recorded with 0 points; one left without
  // attempts is not recorded at all.
  function leave(): SingSession {
    if (round && settings.practice === 'sing' && roundProgress.attempts > 0 && roundProgress.points === null) {
      return finish(0);
    }
    return session;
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
    session,
    progress: roundProgress,
    restart,
    leave,
    attempt,
    help,
    dismissStruggle: () => setSession(dismissStruggle(session)),
  };
}
