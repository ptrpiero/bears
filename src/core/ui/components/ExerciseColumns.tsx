import type { ReactNode } from 'react';

/** The bar with the main action: always in view on a phone held upright, in place in two columns. */
export const actionBarClass =
  'sticky bottom-0 -mx-4 mt-auto bg-linear-to-t from-bg from-80% to-transparent px-4 pt-2 pb-[max(env(safe-area-inset-bottom),1.25rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:static short-landscape:mx-0 short-landscape:bg-none short-landscape:px-0 short-landscape:pt-0 short-landscape:pb-[max(env(safe-area-inset-bottom),0.5rem)] lg:static lg:mx-0 lg:bg-none lg:px-0 lg:pb-0';

/**
 * The frame of every exercise under its top row. A phone held upright stacks the question (or the outcome), what is
 * answered or shown, then what to do next; in short landscape and on large screens `side` takes the right column. The
 * DOM, and so the tab and reading order, is the phone's.
 */
export default function ExerciseColumns({ top, side, sideClassName = '', bottom, pinned = false, stage = false, even = false }: {
  top: ReactNode;
  side: ReactNode;
  sideClassName?: string;
  bottom?: ReactNode;
  /** On a phone `side` keeps to the bottom, right over `bottom`, instead of following `top`. */
  pinned?: boolean;
  /** `top` is the question alone: centred, and a card on large screens. */
  stage?: boolean;
  /** Short landscape: two equal columns, when `side` is not a row of keys that needs its width. */
  even?: boolean;
}) {
  return (
    <div className={`flex flex-1 flex-col gap-4 pt-1.5 short-portrait:gap-3 short-landscape:grid ${even ? 'short-landscape:grid-cols-2' : 'short-landscape:grid-cols-[minmax(0,5fr)_minmax(20.75rem,7fr)]'} short-landscape:grid-rows-[auto_1fr] short-landscape:gap-x-6 short-landscape:gap-y-2 short-landscape:pt-0 short-landscape:max-[36rem]:gap-x-4 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_7fr] lg:grid-rows-[auto_auto] lg:gap-x-10 lg:py-6`}>
      <div
        className={`flex min-w-0 flex-col ${
          stage
            ? 'items-center gap-3 short-landscape:row-span-2 short-landscape:justify-center short-landscape:gap-2.5 lg:row-span-2 lg:min-h-[min(34rem,100dvh-12.5rem)] lg:justify-center lg:gap-6 lg:rounded-card lg:border lg:border-line lg:bg-surface lg:px-6 lg:py-8 lg:shadow-card'
            : 'gap-3 short-landscape:gap-2 lg:gap-5 lg:self-end'
        }`}
      >
        {top}
      </div>
      <div className={`min-w-0 short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 ${sideClassName}`}>{side}</div>
      {bottom && <div className={`flex ${pinned ? 'flex-none short-landscape:flex-1' : 'flex-1'} flex-col gap-3 short-landscape:col-start-1 short-landscape:gap-2 lg:col-start-1 lg:flex-none lg:gap-4`}>{bottom}</div>}
    </div>
  );
}
