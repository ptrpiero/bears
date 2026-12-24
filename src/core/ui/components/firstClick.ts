import type { MouseEvent } from 'react';

/**
 * A click handler that ignores the second click of a double tap. An answer replaces the keys with other buttons under the
 * finger: a double tap on an answer must not press Next, Compare or Try again too.
 */
export const firstClick = (action: () => void) => (event: MouseEvent): void => {
  if (event.detail <= 1) action();
};
