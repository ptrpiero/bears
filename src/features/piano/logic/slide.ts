/**
 * Which key is under a finger, and which keys it meets as it slides. Worked out from the geometry of the keyboard, not
 * from the element that gets the event: all the events of a touch go to the key where it began.
 */
import { PIANO_KEYS } from '../../../core/music/logic/piano';
import { WHITE_KEYS } from './view';

const BLACK_KEYS = PIANO_KEYS.filter(({ black }) => black);

/** Length of the black keys, as a fraction of the white ones. */
export const BLACK_KEY_LENGTH = 0.57;

/** A point of the screen (px). */
export interface Point {
  x: number;
  y: number;
}

/** Where the keyboard is on the screen (px): all of it, and the horizontal stretch `from`-`to` that is in view. */
export interface KeysArea {
  left: number;
  top: number;
  width: number;
  height: number;
  from: number;
  to: number;
}

/** The key (MIDI) under a point, a black one where it lies over the white ones; undefined off the keys in view. */
export function keyAt({ x, y }: Point, { left, top, width, height, from, to }: KeysArea): number | undefined {
  if (x < from || x >= to || y < top || y >= top + height) return undefined;
  const part = (x - left) / width;
  const black = y < top + height * BLACK_KEY_LENGTH
    ? BLACK_KEYS.find((key) => Math.abs(part - key.center) * 100 <= key.width / 2)
    : undefined;
  return (black ?? WHITE_KEYS[Math.floor(part * WHITE_KEYS.length)])?.midi;
}

/**
 * The keys a finger meets in a straight line between two points, both included, each once in a row; undefined where it is
 * off the keys. A quick slide moves by more than a key between two events: without this it would skip some.
 */
export function keysBetween(start: Point, end: Point, area: KeysArea): (number | undefined)[] {
  if (area.width === 0) return [undefined];
  const [dx, dy] = [end.x - start.x, end.y - start.y];
  // Four looks for each width of a black key, the narrowest thing to find.
  const looks = Math.ceil(Math.hypot(dx, dy) / ((area.width * (BLACK_KEYS[0]?.width ?? 1)) / 400)) || 1;
  const keys = [keyAt(start, area)];
  for (let i = 1; i <= looks; i++) {
    const key = keyAt({ x: start.x + (dx * i) / looks, y: start.y + (dy * i) / looks }, area);
    if (key !== keys.at(-1)) keys.push(key);
  }
  return keys;
}
