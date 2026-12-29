import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import { dragged, grabbed, keysInView, movedByKey, WHITE_KEYS } from '../logic/view';

/** One bar per white key, a taller one on every C (viewBox: 10 per key, 22 high). */
const BARS = WHITE_KEYS.map(({ midi }, i) => {
  const height = midi % 12 === 0 ? 22 : 14;
  return `M${i * 10 + 1} ${22 - height}h8v${height}h-8z`;
}).join('');

/**
 * The keyboard overview: a small drawing of all the keys with the part in view marked, and the slider that moves it. A
 * drag of the marked window takes the keys along; a press outside centres the view there first. Arrows move it by a white
 * key, Page Up and Page Down by an octave, Home and End to the ends. It moves only the view, never the reference C.
 *
 * The scroll position of `boardRef` is the only state: the mark and the value follow it through refs, without rendering.
 */
export default function KeysInView({ boardRef, onLeave }: {
  boardRef: RefObject<HTMLDivElement | null>;
  /** The slider loses the focus. */
  onLeave: () => void;
}) {
  const { t, spokenNoteName } = useI18n();
  const sliderRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLSpanElement>(null);
  /** The finger that drags, where it went down, the view at that moment and the width it moves along. */
  const drag = useRef<{ pointer: number; x: number; from: number; width: number } | null>(null);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    let said = '';
    const follow = () => {
      const slider = sliderRef.current;
      const mark = windowRef.current;
      const view = keysInView(board);
      if (!slider || !mark || !view) return;
      mark.style.left = `${(board.scrollLeft / board.scrollWidth) * 100}%`;
      mark.style.width = `${(board.clientWidth / board.scrollWidth) * 100}%`;
      const { first, max, low, high } = view;
      const value = `${first}/${max}/${high}`;
      if (value === said) return;
      said = value;
      slider.setAttribute('aria-valuemax', String(max));
      slider.setAttribute('aria-valuenow', String(first));
      slider.setAttribute('aria-valuetext', t('piano.viewRange', { low: spokenNoteName(low), high: spokenNoteName(high) }));
    };
    follow();
    board.addEventListener('scroll', follow, { passive: true });
    const observer = new ResizeObserver(follow);
    observer.observe(board);
    return () => {
      board.removeEventListener('scroll', follow);
      observer.disconnect();
    };
  }, [boardRef, t, spokenNoteName]);

  /** At once, also with a smooth scroll on its way: the keys must not lag behind the finger. */
  function moveTo(left: number): void {
    boardRef.current?.scrollTo({ left, behavior: 'instant' });
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>): void {
    const board = boardRef.current;
    if (!board || drag.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width === 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const from = grabbed(board, (event.clientX - left) / width);
    drag.current = { pointer: event.pointerId, x: event.clientX, from, width };
    moveTo(from);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>): void {
    const board = boardRef.current;
    const run = drag.current;
    if (!board || run?.pointer !== event.pointerId) return;
    moveTo(dragged(board, run.from, (event.clientX - run.x) / run.width));
  }

  function pointerEnd(event: PointerEvent<HTMLDivElement>): void {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (!boardRef.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const left = movedByKey(boardRef.current, event.key);
    if (left === undefined) return;
    event.preventDefault();
    // Not a shortcut of the piano. Screen readers also send these keys on touch, where no computer keyboard is used.
    event.stopPropagation();
    moveTo(left);
  }

  return (
    <div
      ref={sliderRef}
      role="slider"
      tabIndex={0}
      aria-label={t('piano.view')}
      aria-valuemin={0}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerEnd}
      onPointerCancel={pointerEnd}
      onLostPointerCapture={pointerEnd}
      onKeyDown={keyDown}
      onBlur={onLeave}
      className="relative h-11 min-w-0 flex-1 cursor-grab touch-none select-none rounded-lg active:cursor-grabbing [-webkit-touch-callout:none]"
    >
      <span
        ref={windowRef}
        className="absolute inset-y-0.75 rounded-lg border border-accent-strong bg-accent-soft forced-colors:border-2 forced-colors:border-[Highlight]"
      />
      <svg aria-hidden="true" viewBox={`0 0 ${WHITE_KEYS.length * 10} 22`} preserveAspectRatio="none" className="absolute inset-x-0 bottom-1.75 h-5.5 w-full text-muted/75 forced-colors:text-[CanvasText]">
        <path d={BARS} fill="currentColor" />
      </svg>
    </div>
  );
}
