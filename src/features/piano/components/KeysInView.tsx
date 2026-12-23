import { useEffect, useRef, type RefObject } from 'react';
import { PIANO_KEYS } from '../../../core/music/logic/piano';

const WHITE = PIANO_KEYS.filter(({ black }) => !black);
/** One bar per white key, a taller one on every C (viewBox: 10 per key, 22 high). */
const BARS = WHITE.map(({ midi }, i) => {
  const height = midi % 12 === 0 ? 22 : 14;
  return `M${i * 10 + 1} ${22 - height}h8v${height}h-8z`;
}).join('');

/**
 * A small drawing of the whole keyboard with the part in view marked, so that it is clear where the keys are and that
 * there are more. Only for the eyes: it follows the scroll of `boardRef` through a ref, without rendering.
 */
export default function KeysInView({ boardRef }: { boardRef: RefObject<HTMLDivElement | null> }) {
  const windowRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const follow = () => {
      const mark = windowRef.current;
      if (!mark || board.scrollWidth === 0) return;
      mark.style.left = `${(board.scrollLeft / board.scrollWidth) * 100}%`;
      mark.style.width = `${(board.clientWidth / board.scrollWidth) * 100}%`;
    };
    follow();
    board.addEventListener('scroll', follow, { passive: true });
    const observer = new ResizeObserver(follow);
    observer.observe(board);
    return () => {
      board.removeEventListener('scroll', follow);
      observer.disconnect();
    };
  }, [boardRef]);

  return (
    <div aria-hidden="true" className="relative h-7.5 min-w-0 flex-1">
      <span ref={windowRef} className="absolute -inset-y-1 rounded-lg border border-accent-strong bg-accent-soft" />
      <svg viewBox={`0 0 ${WHITE.length * 10} 22`} preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-5.5 w-full text-muted/45">
        <path d={BARS} fill="currentColor" />
      </svg>
    </div>
  );
}
