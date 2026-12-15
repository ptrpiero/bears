import { useEffect, useEffectEvent, useRef } from 'react';

/**
 * Tools and exercises are one step away from Training. Keep a single same-URL
 * entry, even when switching tools. Native modal dialogs handle Android Back
 * before history traversal. Never recreate the entry in response to Back.
 */
export function useTrainingBack(away: boolean, returnHome: () => void) {
  const pending = useRef(false);
  const onPop = useEffectEvent(() => {
    if (pending.current) {
      // An in-app return initiated this traversal. A new exercise may already
      // have started before the browser delivered the event.
      pending.current = false;
      if (away) history.pushState({ bearsAway: true }, '');
    } else if (away && !history.state?.bearsAway) {
      returnHome();
    }
  });

  useEffect(() => {
    const listener = () => onPop();
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  }, []);

  useEffect(() => {
    if (pending.current) return;
    if (away && !history.state?.bearsAway) {
      history.pushState({ bearsAway: true }, '');
    } else if (!away && history.state?.bearsAway) {
      pending.current = true;
      history.back();
    }
  }, [away]);
}
