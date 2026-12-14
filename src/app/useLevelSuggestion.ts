import { useState } from 'react';
import { levelDownFor, levelUpFor, type LevelSuggestion } from '../logic/mastery';
import { questionDirections } from '../logic/pool';
import type { SingSession } from '../logic/score';
import { pickSuggestion } from '../logic/session';
import type { StatsHistory } from '../logic/stats';
import type { Settings } from '../logic/settings';

export function useLevelSuggestion({ settings, history, session, roundDone }: {
  settings: Settings;
  history: StatsHistory;
  session: SingSession;
  roundDone: boolean;
}): { suggestion: LevelSuggestion | null; dismiss: () => void } {
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const { practice } = settings;
  const level = practice === 'sing' ? settings.singLevel : settings.level;
  const key = (kind: LevelSuggestion['kind']) => `${kind}:${practice}:${level}`;
  const down = dismissed.has(key('down')) ? null : levelDownFor(history.recent, practice, level);
  const up = roundDone && !dismissed.has(key('up'))
    ? levelUpFor(history.recent, practice, level, questionDirections(settings, session))
    : null;
  const suggestion = pickSuggestion(down, up, roundDone);

  function dismiss() {
    if (suggestion) setDismissed(prev => new Set(prev).add(key(suggestion.kind)));
  }
  return { suggestion, dismiss };
}
