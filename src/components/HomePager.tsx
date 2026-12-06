import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { PianoIcon, WaveIcon } from './icons';

type Page = 0 | 1;

interface HomePagerProps {
  /** Pagina principale (allenamento): invariata. */
  train: ReactNode;
  /** Pagina del pianoforte; riceve se è quella in vista. */
  renderPiano: (active: boolean) => ReactNode;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Due pagine affiancate con scorrimento orizzontale nativo (scroll-snap): swipe su touch,
 * trackpad e rotella laterale senza gestire i gesti a mano. Le schede sopra sono l'alternativa
 * esplicita (e per tastiera) allo swipe.
 */
export default function HomePager({ train, renderPiano }: HomePagerProps) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [page, setPage] = useState<Page>(0);
  const pageRef = useRef<Page>(0);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const progress = Math.min(1, Math.max(0, el.scrollLeft / el.clientWidth));
    if (indicator.current) indicator.current.style.transform = `translateX(${progress * 100}%)`;
    const next: Page = progress > 0.5 ? 1 : 0;
    if (next !== pageRef.current) {
      pageRef.current = next;
      setPage(next);
    }
  }, []);

  // Rotazione o ridimensionamento: resta sulla pagina corrente.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      el.scrollTo({ left: pageRef.current * el.clientWidth, behavior: 'instant' });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function goTo(next: Page, focus = false): void {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: next * el.clientWidth, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    if (focus) tabs.current[next]?.focus();
  }

  function onTabKeyDown(e: KeyboardEvent): void {
    if (e.key === 'ArrowRight' || e.key === 'End') {
      e.preventDefault();
      goTo(1, true);
    } else if (e.key === 'ArrowLeft' || e.key === 'Home') {
      e.preventDefault();
      goTo(0, true);
    }
  }

  const items = [
    { label: t('pager.train'), icon: <WaveIcon /> },
    { label: t('pager.piano'), icon: <PianoIcon /> },
  ];

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div
        role="tablist"
        aria-label={t('pager.label')}
        onKeyDown={onTabKeyDown}
        className="relative mx-auto grid w-full max-w-xs grid-cols-2 rounded-full bg-surface-2 p-1"
      >
        <span
          ref={indicator}
          aria-hidden="true"
          className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-surface shadow-sm"
        />
        {items.map((item, i) => (
          <button
            key={i}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`pager-tab-${i}`}
            aria-selected={page === i}
            aria-controls={`pager-panel-${i}`}
            tabIndex={page === i ? 0 : -1}
            onClick={() => goTo(i as Page)}
            className={`relative inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors ${
              page === i ? 'text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex min-h-min flex-1 short-landscape:max-h-[calc(100dvh-9rem)] short-landscape:min-h-0 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {[train, renderPiano(page === 1)].map((content, i) => (
          <div
            key={i}
            role="tabpanel"
            id={`pager-panel-${i}`}
            aria-labelledby={`pager-tab-${i}`}
            inert={page !== i}
            className="flex w-full shrink-0 snap-start snap-always flex-col short-landscape:overflow-y-auto"
          >
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
