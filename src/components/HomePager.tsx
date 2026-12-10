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
  /**
   * Content-sized tab columns, icon above a 12 px label and a measured indicator (needed from four tabs on).
   * Off: equal columns, icon beside a 14 px label (hidden below 379 px) and a translated indicator, as before
   * the Degrees page. TODO(#141): drop the off branch.
   */
  contentSized?: boolean;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Pages side by side with native horizontal scrolling (scroll-snap): swipe on touch, trackpad and
 * horizontal wheel without handling gestures by hand. The tabs above are the explicit (and
 * keyboard) alternative to swiping, and show which page is in view.
 *
 * With `contentSized` (the Degrees page is present) the tabs are content-sized columns (`repeat(n, auto)`: the free space is shared equally), the icon
 * above a 12 px label, so that no label is cut at 320 px in any language (four equal columns cut
 * Italian, French and German). The indicator is therefore measured: in `onScroll` its `left` and
 * `width` interpolate between the two neighbouring tabs' `offsetLeft` / `offsetWidth`, written through
 * a ref (CSSOM, no React state). A ResizeObserver on the tab list and the tabs re-measures it when the
 * font loads, the language changes or the window is resized.
 */
export default function HomePager({ pages, initialPage = 0, onPageChange, contentSized = false }: HomePagerProps) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const tablist = useRef<HTMLDivElement>(null);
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

  /** Places the indicator under the tabs for a (fractional) page position. */
  const placeIndicator = useCallback((progress: number) => {
    const bar = indicator.current;
    const from = tabs.current[Math.floor(progress)];
    const to = tabs.current[Math.ceil(progress)];
    if (!bar || !from || !to) return;
    const k = progress - Math.floor(progress);
    bar.style.left = `${from.offsetLeft + (to.offsetLeft - from.offsetLeft) * k}px`;
    bar.style.width = `${from.offsetWidth + (to.offsetWidth - from.offsetWidth) * k}px`;
  }, []);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const progress = Math.min(count - 1, Math.max(0, el.scrollLeft / el.clientWidth));
    if (contentSized) placeIndicator(progress);
    else if (indicator.current) indicator.current.style.transform = `translateX(${progress * 100}%)`;
    const next = Math.round(progress);
    if (next !== pageRef.current) {
      pageRef.current = next;
      setPage(next);
      onPageChangeRef.current?.(next);
    }
  }, [count, placeIndicator, contentSized]);

  // The indicator starts under the initial tab and follows the tabs' size changes.
  useLayoutEffect(() => {
    if (!contentSized) return;
    placeIndicator(pageRef.current);
    const list = tablist.current;
    if (!list) return;
    const observer = new ResizeObserver(() => placeIndicator(pageRef.current));
    observer.observe(list);
    for (const tab of tabs.current) if (tab) observer.observe(tab);
    return () => observer.disconnect();
  }, [placeIndicator, count, contentSized]);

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
    <div className="flex flex-1 flex-col gap-2">
      <div
        ref={tablist}
        role="tablist"
        aria-label={t('pager.label')}
        onKeyDown={onTabKeyDown}
        className="relative mx-auto grid w-full max-w-sm rounded-full bg-surface-2 p-1"
        style={{ gridTemplateColumns: contentSized ? `repeat(${count}, auto)` : `repeat(${count}, minmax(0, 1fr))` }}
      >
        <span
          ref={indicator}
          aria-hidden="true"
          className={`absolute inset-y-1 rounded-full bg-surface shadow-sm ${contentSized ? '' : 'left-1'}`}
          style={
            contentSized
              ? undefined
              : { width: `calc((100% - 0.5rem) / ${count})`, transform: `translateX(${startPage * 100}%)` }
          }
        />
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
            className={`relative min-h-11 rounded-full font-semibold transition-colors ${
              contentSized
                ? 'flex flex-col items-center justify-center gap-0.5 px-1 py-1 text-xs'
                : 'inline-flex min-w-0 items-center justify-center gap-1.5 px-1 text-sm max-[359px]:text-xs'
            } ${
              page === i ? 'text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            <span className={`shrink-0 ${contentSized ? 'text-base' : 'max-[379px]:hidden'}`}>{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="relative flex min-h-min flex-1 short-landscape:max-h-[calc(100dvh-9rem)] short-landscape:min-h-0 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
            className="relative flex w-full shrink-0 snap-start snap-always flex-col short-landscape:overflow-y-auto"
          >
            {item.render(page === i)}
          </div>
        ))}
      </div>
    </div>
  );
}
