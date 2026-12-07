import { useMemo, useState } from 'react';
import type { Direction } from '../logic/modes';
import { levelUpFor, type LevelSuggestion } from '../logic/mastery';
import { questionDirections } from '../logic/pool';
import { isStruggling, type SingSession } from '../logic/score';
import { errorsAt, nextErrorStreak, pickSuggestion, previousLevel, type ErrorStreak } from '../logic/session';
import type { StatsHistory } from '../logic/stats';
import type { Settings } from '../storage';

/** Wrong answers in a row (listening) after which the previous level is suggested. */
const ERROR_THRESHOLD = 3;

export interface LevelSuggestionState {
  /** The banner to show: the lower level, or the next one once the round is over. */
  suggestion: LevelSuggestion | null;
  /** A listening answer, for the wrong answers in a row. */
  noteAnswer: (correct: boolean) => void;
  /** "Stay here": hides the suggestion (the next level until reload, the lower one until it is due again). */
  dismiss: () => void;
}

export function useLevelSuggestion({
  settings,
  history,
  session,
  roundDone,
  onDismissStruggle,
}: {
  settings: Settings;
  history: StatsHistory;
  /** The singing session (points of the last rounds, descending unlock). */
  session: SingSession;
  /** The current round is over: only then the next level may be offered. */
  roundDone: boolean;
  /** "Stay here" on the lower level in singing. */
  onDismissStruggle: () => void;
}): LevelSuggestionState {
  // In memory only: reset when the page is reloaded.
  const [errors, setErrors] = useState<ErrorStreak>({ level: settings.level, count: 0 });
  // Level-up proposals the user declined in this session ("practice:level").
  const [levelUpDismissed, setLevelUpDismissed] = useState<ReadonlySet<string>>(() => new Set());

  const singing = settings.practice === 'sing';
  const practiceLevel = singing ? settings.singLevel : settings.level;
  const levelKey = `${settings.practice}:${practiceLevel}`;
  // Mastery also requires every direction of the current pool (e.g. descending once unlocked in singing).
  const levelDirections = questionDirections(settings, session).join(',');
  const levelUp = useMemo(
    () => levelUpFor(history, settings.practice, practiceLevel, levelDirections.split(',') as Direction[]),
    [history, settings.practice, practiceLevel, levelDirections],
  );
  // In singing the lower level depends on the points of the last rounds, in listening on errors in a row.
  const struggling = singing
    ? isStruggling(session, settings.singLevel)
    : errorsAt(errors, settings.level) >= ERROR_THRESHOLD;
  const lowerLevel = struggling ? previousLevel(practiceLevel) : null;
  const suggestion = pickSuggestion(lowerLevel, levelUp, roundDone && !levelUpDismissed.has(levelKey));

  function noteAnswer(correct: boolean): void {
    setErrors((prev) => nextErrorStreak(prev, settings.level, correct));
  }

  function dismiss(): void {
    if (suggestion?.kind === 'up') setLevelUpDismissed((prev) => new Set(prev).add(levelKey));
    else if (singing) onDismissStruggle();
    else setErrors({ level: settings.level, count: 0 });
  }

  return { suggestion, noteAnswer, dismiss };
}
