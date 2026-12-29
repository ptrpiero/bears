/**
 * The part of the keyboard in view, and how the overview moves it. Everything is worked out from the scroll position of
 * the keys, the only place where the view is kept: the overview has no position of its own. Positions are in px of the
 * keyboard, and "part" is a fraction of its whole width (0-1), the same on the keyboard and on the overview.
 */
import { PIANO_KEYS } from '../../../core/music/logic/piano';

/** The sizes read from the scrolling element that holds the keys. */
export type BoardView = Pick<Element, 'scrollLeft' | 'clientWidth' | 'scrollWidth'>;

/** The white keys, which set the scale of the keyboard: all of them have the same width. */
export const WHITE_KEYS = PIANO_KEYS.filter(({ black }) => !black);

const OCTAVE = 7;

/** Furthest scroll position. */
const end = ({ clientWidth, scrollWidth }: BoardView): number => Math.max(0, scrollWidth - clientWidth);

const kept = (view: BoardView, position: number): number => Math.min(end(view), Math.max(0, position));

export interface KeysInView {
  /** Index of the first white key in view, and the last value it can take. */
  first: number;
  max: number;
  /** First and last white key in view (MIDI). */
  low: number;
  high: number;
}

/** The white keys in view, counting those that show for at least half; undefined without a layout. */
export function keysInView(view: BoardView): KeysInView | undefined {
  const step = view.scrollWidth / WHITE_KEYS.length;
  if (step === 0) return undefined;
  const first = Math.round(view.scrollLeft / step);
  const last = Math.round((view.scrollLeft + view.clientWidth) / step) - 1;
  const low = WHITE_KEYS[first];
  const high = WHITE_KEYS[Math.min(WHITE_KEYS.length - 1, last)];
  if (!low || !high) return undefined;
  return { first, max: Math.round(end(view) / step), low: low.midi, high: high.midi };
}

/** White keys to move by, for each key that moves a slider. */
const STEPS = new Map([
  ['ArrowRight', 1], ['ArrowUp', 1], ['ArrowLeft', -1], ['ArrowDown', -1],
  ['PageUp', OCTAVE], ['PageDown', -OCTAVE], ['Home', -Infinity], ['End', Infinity],
]);

/** Where a navigation key takes the view, with a white key at its left edge; undefined for any other key. */
export function movedByKey(view: BoardView, key: string): number | undefined {
  const by = STEPS.get(key);
  const now = keysInView(view);
  if (by === undefined || !now) return undefined;
  return kept(view, ((now.first + by) * view.scrollWidth) / WHITE_KEYS.length);
}

/** Where the view is once a finger is down on `part`: as it was inside the marked window, else centred on the finger. */
export function grabbed(view: BoardView, part: number): number {
  const x = part * view.scrollWidth;
  const inside = x >= view.scrollLeft && x <= view.scrollLeft + view.clientWidth;
  return inside ? view.scrollLeft : kept(view, x - view.clientWidth / 2);
}

/** Where the view is after a drag that began at `from` and has moved by `part`. */
export function dragged(view: BoardView, from: number, part: number): number {
  return kept(view, from + part * view.scrollWidth);
}
