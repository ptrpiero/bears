import { useEffect, useEffectEvent, useRef } from 'react';

/** How many of the app's own entries are open at the current one: `bearsAway` was `true` before there could be two. */
function entriesOpen(): number {
  return Number(history.state?.bearsAway ?? 0);
}

/**
 * Back goes one step nearer to Training: `depth` is how many steps away the app is (a tool or an exercise: 1; a screen
 * over another section, such as Voice's range question: 2), with one same-URL entry for each. Switching tools adds
 * none. Native modal dialogs handle Android Back before history traversal. Never recreate an entry in response to Back.
 *
 * `returnTo` receives the depth Back has reached.
 */
export function useTrainingBack(depth: number, returnTo: (depth: number) => void) {
  const pending = useRef(false);
  const align = useEffectEvent(() => {
    const open = entriesOpen();
    for (let next = open + 1; next <= depth; next++) history.pushState({ bearsAway: next }, '');
    if (open > depth) {
      pending.current = true;
      history.go(depth - open);
    }
  });
  const onPop = useEffectEvent(() => {
    if (pending.current) {
      // An in-app return initiated this traversal. A new exercise may already
      // have started before the browser delivered the event.
      pending.current = false;
      align();
    } else if (entriesOpen() < depth) {
      returnTo(entriesOpen());
    }
  });

  useEffect(() => {
    const listener = () => onPop();
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  }, []);

  useEffect(() => {
    if (!pending.current) align();
  }, [depth]);
}
