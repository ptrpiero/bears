import type { ReactNode } from 'react';
import { CheckIcon, ReplayIcon } from './icons';

/** What an answer turned out to be. `null` before it. */
export interface Outcome {
  right: boolean;
  title: string;
  /** What was right and, after a miss, what was chosen. */
  detail: ReactNode;
}

/**
 * The outcome of an answer, the same card in every exercise: a disc with a tick or, after a miss, the "go again" arrow
 * (a miss is part of learning, never a cross), a short title and what was right. The live region is mounted before the
 * answer, so the card is announced once when it appears.
 */
export default function OutcomeCard({ outcome, className = '' }: { outcome: Outcome | null; className?: string }) {
  return (
    <div aria-live="polite" aria-atomic="true" className={outcome ? className : 'sr-only'}>
      {outcome && (
        <div
          className={`flex items-center gap-3.5 rounded-[1.625rem] border px-4.5 py-4 shadow-card motion-safe:animate-rise short-landscape:gap-3 short-landscape:px-3.5 short-landscape:py-2.5 ${
            outcome.right ? 'border-success bg-success-soft text-success-text' : 'border-danger bg-danger-soft text-danger-text'
          }`}
        >
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full border border-line bg-surface text-2xl short-landscape:size-9 short-landscape:text-lg short-landscape:max-[40rem]:hidden">
            {outcome.right ? <CheckIcon /> : <ReplayIcon />}
          </span>
          <div className="min-w-0">
            <p className="text-2xl leading-tight font-extrabold short-landscape:text-lg">{outcome.title}</p>{' '}
            <div className="mt-0.5 text-[0.9375rem] leading-snug short-landscape:text-sm">{outcome.detail}</div>
          </div>
        </div>
      )}
    </div>
  );
}
