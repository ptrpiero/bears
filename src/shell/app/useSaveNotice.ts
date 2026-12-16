/** Reports the first storage failure in a session and lets the user dismiss the notice. */
import { useCallback, useState } from 'react';

export interface SaveNoticeState {
  /** A save failed (storage full or blocked) and the notice has not been dismissed yet. */
  shown: boolean;
  dismiss: () => void;
  /** Reports the result of a save (the boolean the storage functions return): a failure shows the notice. */
  checkSaved: (saved: boolean) => void;
}

/**
 * The state of `SaveNotice`, shared by every persisted store (interval keys, functional key): a discreet
 * notice, once per session. The result comes from an external system (localStorage), so it is reported after
 * the effect, not inside it.
 */
export function useSaveNotice(): SaveNoticeState {
  const [state, setState] = useState<'none' | 'shown' | 'dismissed'>('none');
  const checkSaved = useCallback((saved: boolean) => {
    if (!saved) queueMicrotask(() => setState((n) => (n === 'none' ? 'shown' : n)));
  }, []);
  const dismiss = useCallback(() => setState('dismissed'), []);
  return { shown: state === 'shown', dismiss, checkSaved };
}
