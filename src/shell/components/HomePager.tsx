import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useI18n } from '../../core/i18n';
import { selectedClass } from '../../core/ui/components/styles';

export interface PagerPage {
  label: string;
  icon: ReactNode;
  /** Page content; `active` is true while the page is in view. */
  render: (active: boolean) => ReactNode;
}

interface HomePagerProps {
  pages: readonly PagerPage[];
  /** Selected page, including programmatic returns to Training. */
  page: number;
  /** Called with the index of the page in view: whenever it changes. */
  onPageChange?: (index: number) => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** How far the pages are scrolled, in pages (1.5: halfway from the second to the third); null without a layout. */
function pagesScrolled(scroller: HTMLElement | null, count: number): number | null {
  if (!scroller || scroller.clientWidth === 0) return null;
  return Math.min(count - 1, Math.max(0, scroller.scrollLeft / scroller.clientWidth));
}

/**
 * Pages side by side with native horizontal scrolling (scroll-snap): swipe on touch, trackpad and
 * horizontal wheel without handling gestures by hand. The tab bar at the bottom is the explicit (and
 * keyboard) alternative to swiping, and shows which page is in view.
 */
export default function HomePager({ pages, page, onPageChange }: HomePagerProps) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = pages.length;
  const pageRef = useRef(page);
  const destination = useRef<number | null>(null);
  /** Width of the pages when they were last aligned; 0 without a layout. */
  const alignedWidth = useRef(0);

  const onPageChangeRef = useRef(onPageChange);
  useEffect(() => {
    onPageChangeRef.current = onPageChange;
  });
  /**
   * Puts the filled, ringed shape of the current tab where the pages are: over a tab at rest, and between two of them
   * during a swipe, in place and in width. The tabs are as wide as their labels need, so both are measured.
   */
  const placeIndicator = useCallback(() => {
    const bar = indicator.current?.parentElement;
    if (!indicator.current || !bar) return;
    const progress = pagesScrolled(scroller.current, count) ?? pageRef.current;
    const from = tabs.current[Math.floor(progress)]?.getBoundingClientRect();
    const to = tabs.current[Math.ceil(progress)]?.getBoundingClientRect();
    if (!from || !to) return;
    const between = (a: number, b: number) => a + (b - a) * (progress % 1);
    const origin = bar.getBoundingClientRect().left + bar.clientLeft;
    indicator.current.style.left = `${between(from.left, to.left) - origin}px`;
    indicator.current.style.width = `${between(from.width, to.width)}px`;
  }, [count]);

  const onScroll = useCallback(() => {
    // A resize during a scroll: the position still belongs to the old width, and the observer below aligns the page.
    if (alignedWidth.current > 0 && scroller.current?.clientWidth !== alignedWidth.current) return;
    const progress = pagesScrolled(scroller.current, count);
    if (progress === null) return;
    placeIndicator();
    const next = Math.round(progress);
    // Follow the animation without activating sections we only pass through.
    if (destination.current !== null && next !== destination.current) return;
    destination.current = null;
    if (next !== pageRef.current) {
      pageRef.current = next;
      onPageChangeRef.current?.(next);
    }
  }, [count, placeIndicator]);

  // Back can change the selected page without a swipe. Avoid interrupting
  // smooth scrolling when the change came from onScroll itself.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || pageRef.current === page) return;
    destination.current = null;
    pageRef.current = page;
    el.scrollTo({ left: page * el.clientWidth, behavior: 'instant' });
    placeIndicator();
    if (tabs.current.includes(document.activeElement as HTMLButtonElement)) tabs.current[page]?.focus();
  }, [page, placeIndicator]);

  // Opening, rotation or resize: stay on the current page. Only a new width moves the pages: a page that mounts and
  // makes the pager taller must not stop a scroll on its way.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const align = () => {
      alignedWidth.current = el.clientWidth;
      el.scrollTo({ left: (destination.current ?? pageRef.current) * el.clientWidth, behavior: 'instant' });
    };
    align();
    placeIndicator();
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== alignedWidth.current) align();
      placeIndicator();
    });
    observer.observe(el);
    // The font arriving, another language or a larger text change the tabs and not the pages.
    for (const tab of tabs.current) if (tab) observer.observe(tab);
    return () => observer.disconnect();
  }, [placeIndicator]);

  function goTo(next: number, focus = false): void {
    const el = scroller.current;
    if (!el) return;
    const target = Math.min(count - 1, Math.max(0, next));
    const left = target * el.clientWidth;
    destination.current = target;
    el.scrollTo({ left, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    // Retargeting a slide to the current position may produce no further scroll event.
    if (el.scrollLeft === left) onScroll();
    if (focus) tabs.current[target]?.focus();
  }

  // Hand control back to a gesture at its start. A late scrollend can belong to a previous tab change.
  function resumeSwiping(): void {
    destination.current = null;
  }

  function onTabKeyDown(e: KeyboardEvent): void {
    const current = destination.current ?? page;
    const keys: Record<string, number> = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: count - 1 };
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
        onPointerDown={resumeSwiping}
        onWheel={resumeSwiping}
        className="relative -mx-4 flex min-h-min flex-1 short-landscape:max-h-[calc(100dvh-7.375rem)] short-landscape:min-h-0 short-portrait:max-h-[calc(100dvh-10.125rem)] short-portrait:min-h-0 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
            // The side padding is the page's margin: it keeps the shadows of the next page out of view.
            className="relative flex w-full shrink-0 snap-start px-4 snap-always flex-col short-landscape:overflow-y-auto short-portrait:overflow-y-auto short-portrait:overscroll-y-contain"
          >
            {item.render(page === i)}
          </div>
        ))}
      </div>

      {/* Sticky and in flow: the bar keeps its own height (pages are never covered), it is not part of the a11y tree. */}
      <div className="sticky bottom-0 z-30 -mx-4 bg-linear-to-t from-bg from-70% to-transparent px-3 min-[375px]:px-4 pt-2 pb-[max(env(safe-area-inset-bottom),1rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:mx-0 lg:px-0 lg:pb-0 short-landscape:mx-0 short-landscape:bg-none short-landscape:px-0 short-landscape:pt-1 short-landscape:pb-[max(env(safe-area-inset-bottom),0.25rem)]">
        <div
          role="tablist"
          aria-label={t('pager.label')}
          onKeyDown={onTabKeyDown}
          className="relative mx-auto flex max-w-lg gap-1 rounded-[1.875rem] border border-line bg-surface p-1.5 shadow-card lg:max-w-120 short-landscape:max-w-none short-landscape:rounded-card short-landscape:p-1"
        >
          <span
            ref={indicator}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-1.5 rounded-button short-landscape:inset-y-1 ${selectedClass}`}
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
              className={`relative flex min-h-15 min-w-11 flex-auto flex-col items-center justify-center gap-0.75 rounded-button px-1.25 transition-colors duration-150 focus-visible:-outline-offset-2 short-landscape:min-h-11 short-landscape:flex-row short-landscape:gap-2 ${
                page === i ? 'text-accent-text' : 'text-muted hover:text-ink'
              }`}
            >
              <span className={`text-2xl leading-none short-landscape:text-xl ${page === i ? 'motion-safe:animate-tab-pop' : ''}`}>
                {item.icon}
              </span>
              <span className="max-w-full truncate text-xs leading-4 short-landscape:min-w-0 short-landscape:text-sm">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
