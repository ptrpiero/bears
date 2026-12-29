/**
 * Playing with the fingers, or with a mouse that has its main button down: each one is followed by itself across the
 * whole keyboard, entering the keys it meets and leaving them behind. Off the keyboard it holds none; still down, it
 * plays again when it comes back. The keyboard captures it, so a finger lifted elsewhere never leaves a note on.
 */
import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { MAX_KEY_VOICES } from '../../../core/audio/envelope';
import { PIANO_KEYS } from '../../../core/music/logic/piano';
import { keyAt, keysBetween, type KeysArea, type Point } from '../logic/slide';

/** A finger that stays on a key for this long (ms) has ended its slide, for what is said about it. */
export const SLIDE_SETTLE_MS = 400;

/** The click a browser sends after a tap comes within this time (ms) of the lift: the tap has already played. */
export const CLICK_AFTER_TAP_MS = 500;

interface Finger {
  at: Point;
  /** The key under it now, the first one it played and the last one. */
  key: number | undefined;
  first: number;
  last: number;
}

interface KeySlideOptions {
  /** The scrolling element around the keys. */
  boardRef: RefObject<HTMLElement | null>;
  /** `by` tells one finger from another, and from the other ways to hold a key. */
  onEnter: (midi: number, by: string) => void;
  onLeave: (midi: number, by: string) => void;
  /** A finger goes down on this key. */
  onDown: (midi: number) => void;
  /** A finger that has played more than one key is lifted: the last of them. */
  onSlid: (midi: number) => void;
}

const holder = (pointer: number): string => `pointer ${pointer}`;
const pointOf = ({ clientX, clientY }: PointerEvent): Point => ({ x: clientX, y: clientY });

/** The key that got an event, for a tap made by a program that says nothing of where it is. The keys are in pitch order. */
function keyOf({ currentTarget, target }: PointerEvent<HTMLElement>): number | undefined {
  return PIANO_KEYS[Array.from(currentTarget.children).findIndex((key) => key.contains(target as Node))]?.midi;
}

export function useKeySlide({ boardRef, onEnter, onLeave, onDown, onSlid }: KeySlideOptions): {
  /** A finger is moving from key to key. */
  sliding: boolean;
  /** Stops following the fingers still down. The caller releases their keys. */
  forgetFingers: () => void;
  /** For the element that holds the keys, as wide as all of them, with the 88 keys as its children. */
  handlers: HTMLAttributes<HTMLElement>;
} {
  const fingers = useRef(new Map<number, Finger>());
  const [sliding, setSliding] = useState(false);
  const settle = useRef<number | undefined>(undefined);
  /** When a finger was last lifted, on the clock of the events. */
  const lifted = useRef(-Infinity);

  const settled = useCallback(() => {
    window.clearTimeout(settle.current);
    setSliding(false);
  }, []);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  const forgetFingers = useCallback(() => {
    fingers.current.clear();
    settled();
  }, [settled]);

  function areaOf(keys: HTMLElement): KeysArea {
    const { left, top, width, height } = keys.getBoundingClientRect();
    const view = boardRef.current?.getBoundingClientRect();
    return { left, top, width, height, from: view?.left ?? left, to: view?.right ?? left + width };
  }

  function onPointerDown(event: PointerEvent<HTMLElement>): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const at = pointOf(event);
    const key = keyAt(at, areaOf(event.currentTarget)) ?? keyOf(event);
    if (key === undefined) return;
    event.preventDefault();
    fingers.current.set(event.pointerId, { at, key, first: key, last: key });
    onDown(key);
    onEnter(key, holder(event.pointerId));
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Voice control and the like send pointers that the browser does not know: they do not slide.
    }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>): void {
    const finger = fingers.current.get(event.pointerId);
    if (!finger) return;
    const at = pointOf(event);
    // More keys than can sound together: a jump of the mouse, or a page that stalled. The last ones count.
    for (const key of keysBetween(finger.at, at, areaOf(event.currentTarget)).slice(-MAX_KEY_VOICES)) {
      if (key === finger.key) continue;
      // Leaves before it enters: one finger plays notes in a row, never two together.
      if (finger.key !== undefined) onLeave(finger.key, holder(event.pointerId));
      finger.key = key;
      if (key === undefined) continue;
      finger.last = key;
      onEnter(key, holder(event.pointerId));
      window.clearTimeout(settle.current);
      settle.current = window.setTimeout(settled, SLIDE_SETTLE_MS);
      setSliding(true);
    }
    finger.at = at;
  }

  function end(event: PointerEvent<HTMLElement>): void {
    const finger = fingers.current.get(event.pointerId);
    if (!finger) return;
    fingers.current.delete(event.pointerId);
    if (finger.key !== undefined) onLeave(finger.key, holder(event.pointerId));
    if (finger.last !== finger.first) onSlid(finger.last);
    if (fingers.current.size === 0) settled();
  }

  function onPointerUp(event: PointerEvent<HTMLElement>): void {
    lifted.current = event.timeStamp;
    end(event);
  }

  /** Any other click reaches its key, which plays: assistive technology may send one without a pointer. */
  function onClickCapture(event: MouseEvent<HTMLElement>): void {
    if (event.timeStamp - lifted.current <= CLICK_AFTER_TAP_MS) event.stopPropagation();
  }

  return {
    sliding,
    forgetFingers,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onClickCapture,
      onPointerCancel: end,
      // Not the capture a touched key loses as the keyboard takes it.
      onLostPointerCapture: (event) => {
        if (event.target === event.currentTarget) end(event);
      },
      onContextMenu: (event) => event.preventDefault(),
    },
  };
}
