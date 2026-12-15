import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';

export interface PagerPage {
  label: string;
  icon: ReactNode;
  /** Page content; `active` is true while the page is in view. */
  render: (active: boolean) => ReactNode;
}

interface HomePagerProps {
  pages: readonly PagerPage[];
  /** Page shown when the pager opens (every time it is mounted). */
  initialPage?: number;
  /** Called with the index of the page in view: once on mount (the initial page) and whenever it changes. */
  onPageChange?: (index: number) => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Pages side by side with native horizontal scrolling (scroll-snap): swipe on touch, trackpad and
 * horizontal wheel without handling gestures by hand. The tab bar at the bottom is the explicit (and
 * keyboard) alternative to swiping, and shows which page is in view.
 *
 * The tab bar has four equal columns (every label fits at 320 px in every language: `truncate` is the
 * last resort). Its indicator is one element a quarter of the bar wide, moved with `translateX` in
 * `onScroll` through a ref (CSSOM, no React state per frame); a thin separator between the second and
 * third column groups the exercises (Intervals, Degrees) apart from the tools (Piano, Tuner). The bar is a
 * floating rounded card inset from the screen edges (64 px tall, 28 px radius, a soft shadow), compact in
 * short landscape (icon and label in a row).
 *
 * Four pages: the separator sits at the middle of the bar.
 */
export default function HomePager({ pages, initialPage = 0, onPageChange }: HomePagerProps) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = pages.length;
  const startPage = Math.min(count - 1, Math.max(0, initialPage));
  const [page, setPage] = useState(startPage);
  const pageRef = useRef(startPage);

  const onPageChangeRef = useRef(onPageChange);
  useEffect(() => {
    onPageChangeRef.current = onPageChange;
  });
  // The owner learns the page the pager opened on (it may differ from its last report after a remount).
  useEffect(() => {
    onPageChangeRef.current?.(pageRef.current);
  }, []);

  /** Moves the indicator to a (fractional) page position; its width is one tab, so the percentage is one page. */
  const placeIndicator = useCallback((progress: number) => {
    if (indicator.current) indicator.current.style.transform = `translateX(${progress * 100}%)`;
  }, []);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const progress = Math.min(count - 1, Math.max(0, el.scrollLeft / el.clientWidth));
    placeIndicator(progress);
    const next = Math.round(progress);
    if (next !== pageRef.current) {
      pageRef.current = next;
      setPage(next);
      onPageChangeRef.current?.(next);
    }
  }, [count, placeIndicator]);

  // The indicator starts under the initial tab.
  useLayoutEffect(() => {
    placeIndicator(pageRef.current);
  }, [placeIndicator]);

  // Opening, rotation or resize: stay on the current page (the first measure scrolls to `initialPage`).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      el.scrollTo({ left: pageRef.current * el.clientWidth, behavior: 'instant' });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function goTo(next: number, focus = false): void {
    const el = scroller.current;
    if (!el) return;
    const target = Math.min(count - 1, Math.max(0, next));
    el.scrollTo({ left: target * el.clientWidth, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    if (focus) tabs.current[target]?.focus();
  }

  function onTabKeyDown(e: KeyboardEvent): void {
    const keys: Record<string, number> = { ArrowRight: page + 1, ArrowLeft: page - 1, Home: 0, End: count - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    goTo(keys[e.key] as number, true);
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Short viewports leave room for the header and tab bar. The active panel handles any overflow. */}
      <div
        ref={scroller}
        onScroll={onScroll}
        className="relative flex min-h-min flex-1 short-landscape:max-h-[calc(100dvh-7.625rem)] short-landscape:min-h-0 short-portrait:max-h-[calc(100dvh-9.5rem)] short-portrait:min-h-0 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((item, i) => (
          <div
            key={i}
            role="tabpanel"
            id={`pager-panel-${i}`}
            aria-labelledby={`pager-tab-${i}`}
            inert={page !== i}
            // `relative`: absolutely positioned content (e.g. `sr-only` headings) stays inside the
            // scroller; otherwise pages out of view widen the document and mobile browsers zoom out.
            className="relative flex w-full shrink-0 snap-start snap-always flex-col short-landscape:overflow-y-auto short-portrait:overflow-y-auto short-portrait:overscroll-y-contain"
          >
            {item.render(page === i)}
          </div>
        ))}
      </div>

      {/* Sticky and in flow: the bar keeps its own height (pages are never covered), it is not part of the a11y tree. */}
      <div className="sticky bottom-0 z-30 -mx-4 bg-linear-to-t from-bg from-70% to-transparent px-3 max-[359px]:px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:mx-0 lg:px-0 lg:pb-4 short-landscape:mx-0 short-landscape:bg-none short-landscape:px-0 short-landscape:pt-1 short-landscape:pb-[max(env(safe-area-inset-bottom),0.25rem)]">
        <div
          role="tablist"
          aria-label={t('pager.label')}
          onKeyDown={onTabKeyDown}
          className="relative mx-auto grid max-w-lg grid-cols-4 rounded-[28px] border border-line bg-surface shadow-[0_6px_20px_color-mix(in_oklab,var(--ink)_14%,transparent)] short-landscape:max-w-none short-landscape:rounded-2xl"
        >
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 h-7 w-px -translate-y-1/2 bg-line short-landscape:h-6" />
          <span
            ref={indicator}
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-0 flex h-8 w-1/4 justify-center short-landscape:top-1 short-landscape:h-9"
          >
            <span className="h-full w-14 rounded-full bg-accent-soft short-landscape:w-full" />
          </span>
          {pages.map((item, i) => (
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
              onClick={() => goTo(i)}
              className={`relative flex min-h-16 min-w-0 flex-col items-center justify-start gap-1 rounded-3xl px-0 pt-2 pb-1.5 transition-colors duration-150 focus-visible:-outline-offset-2 short-landscape:min-h-11 short-landscape:flex-row short-landscape:justify-center short-landscape:gap-2 short-landscape:rounded-2xl short-landscape:py-0 ${
                page === i ? 'text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              <span
                className={`flex h-8 w-14 shrink-0 items-center justify-center text-[22px] short-landscape:h-auto short-landscape:w-auto short-landscape:text-base ${page === i ? 'motion-safe:animate-tab-pop' : ''}`}
              >
                {item.icon}
              </span>
              <span className="block w-full truncate text-center text-xs leading-4 font-semibold max-[359px]:text-[11px] max-[339px]:text-[10px] short-landscape:w-auto short-landscape:min-w-0 short-landscape:text-xs">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
