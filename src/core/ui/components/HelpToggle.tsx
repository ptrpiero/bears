import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { HelpIcon } from './icons';

/** The bubble keeps this distance (px) from the screen's edges. */
const HELP_MARGIN = 12;
/** Room (px) between the button and the bubble. */
const GAP = 6;

/** Where the bubble goes on the screen. Fixed, so that no scrolling container (the home pager) cuts it. */
interface Placement {
  left: number;
  top: number;
  above: boolean;
  /** The arrow's centre, from the bubble's left edge. */
  arrow: number;
}

/**
 * A "?" that explains one idea on demand, in one or two short sentences: a real button named "What's this?" and a
 * text-only bubble in a status region, so opening it is announced. A tap opens it; a tap anywhere else, a second tap or
 * Escape close it, with no timer and nothing on hover. The document's click listener also closes it when another "?" is
 * opened, from the keyboard too, so only one is open at a time.
 *
 * Never on a primary action, and never the only place where something essential is said. The bubble stays
 * `HELP_MARGIN` px inside the screen, below the button or above it when there is no room.
 */
export default function HelpToggle({ text, className = '' }: { text: string; className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = button.current?.getBoundingClientRect();
      const box = bubble.current?.getBoundingClientRect();
      if (!anchor || !box) return;
      const screen = document.documentElement.clientWidth;
      const centre = anchor.left + anchor.width / 2;
      const left = Math.max(HELP_MARGIN, Math.min(centre - box.width / 2, screen - HELP_MARGIN - box.width));
      const above = anchor.bottom + GAP + box.height > window.innerHeight - HELP_MARGIN && anchor.top - GAP - box.height >= HELP_MARGIN;
      setPlacement({ left, top: above ? anchor.top - GAP - box.height : anchor.bottom + GAP, above, arrow: centre - left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, text]);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      setOpen(false);
      // A tap on nothing leaves the focus nowhere: back to the "?".
      if (document.activeElement === null || document.activeElement === document.body) button.current?.focus({ preventScroll: true });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      button.current?.focus({ preventScroll: true });
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <span ref={root} className={`relative inline-flex shrink-0 ${className}`}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={t('help.open')}
        onClick={() => setOpen((shown) => !shown)}
        className={`group grid size-11 place-items-center rounded-full ${open ? 'text-accent-text' : 'text-muted'}`}
      >
        <span className={`grid size-8 place-items-center rounded-full text-[1.375rem] transition-colors ${open ? 'bg-accent-soft' : 'group-hover:bg-surface-2'}`}>
          <HelpIcon />
        </span>
      </button>
      <span role="status" className="contents">
        {open && (
          <span
            ref={bubble}
            style={placement ? { left: placement.left, top: placement.top } : undefined}
            className={`fixed z-40 w-70 max-w-[calc(100vw-1.5rem)] rounded-[1.125rem] border border-line bg-surface px-3.5 py-3 text-left text-sm leading-snug font-bold text-ink shadow-bubble ${placement ? '' : 'invisible'}`}
          >
            <span
              aria-hidden="true"
              style={{ left: (placement?.arrow ?? 0) - 6 }}
              className={`absolute size-3 rotate-45 border-line bg-surface ${placement?.above ? '-bottom-1.75 border-r border-b' : '-top-1.75 border-t border-l'}`}
            />
            {text}
          </span>
        )}
      </span>
    </span>
  );
}
