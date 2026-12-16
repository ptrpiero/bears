/** Offers a level after evaluating practice history, with lower-level offers taking priority and dismissals kept for the session. */
import { useState } from 'react';
import { levelDownFor, levelUpFor, type LevelSuggestion } from '../../../core/intervals/logic/mastery';
import { poolDirections } from '../../../core/intervals/logic/modes';
import { questionPool } from '../../../core/intervals/logic/pool';
import { pickSuggestion } from '../../../core/intervals/logic/session';
import type { StatsHistory } from '../../../core/intervals/logic/stats';
import type { Settings } from '../../../core/settings/logic/settings';

export function useLevelSuggestion({ settings, history, roundDone }: {
  settings: Settings;
  history: StatsHistory;
  roundDone: boolean;
}): { suggestion: LevelSuggestion | null; dismiss: () => void } {
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const { practice } = settings;
  const level = practice === 'sing' ? settings.singLevel : settings.level;
  const key = (kind: LevelSuggestion['kind']) => `${kind}:${practice}:${level}`;
  const pool = questionPool(settings);
  const down = dismissed.has(key('down')) ? null : levelDownFor(history.recent, practice, level, pool.intervals);
  const up = roundDone && !dismissed.has(key('up'))
    ? levelUpFor(history.recent, practice, level, poolDirections(pool.mode, pool.directions), pool.intervals)
    : null;
  const suggestion = pickSuggestion(down, up, roundDone);

  function dismiss() {
    if (suggestion) setDismissed(prev => new Set(prev).add(key(suggestion.kind)));
  }
  return { suggestion, dismiss };
}
