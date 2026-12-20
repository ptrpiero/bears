import type { ReactNode } from 'react';
import { ChevronDownIcon } from './icons';
import { chipClass } from './chips';

/** Classes of a Start screen's section, inside the setup column of `HomeScreen` (a grid in short landscape). */
export const setupSection = 'flex flex-col items-center gap-3 text-center short-portrait:gap-2 short-landscape:contents';

/** What the chosen exercise asks, in one sentence, and the settings to change before Start. */
export function SetupDetails({ goal, children }: { goal: string; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col items-center gap-3 short-portrait:gap-2 short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:gap-2 short-landscape:self-center">
      {/* Two lines kept, so the controls below stay put when the sentence changes. */}
      <p className="flex min-h-10 items-center text-sm leading-5 text-balance text-muted">{goal}</p>
      {children}
    </div>
  );
}

/** Start and what may follow it. */
export function SetupStart({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 flex flex-col items-center gap-3 short-portrait:mt-1 short-portrait:gap-1 short-landscape:col-start-3 short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:mt-0 short-landscape:gap-1 short-landscape:self-center">
      {children}
    </div>
  );
}

/** A setting that opens a sheet: its value and, muted, what it holds. `label` names the setting when the value alone would not. */
export function SetupChip({ label, icon, summary, summarySpoken, onClick, children }: {
  label?: string;
  icon?: ReactNode;
  summary?: string;
  /** What a screen reader says instead of `summary` ("flat 3" for "♭3"). */
  summarySpoken?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog" className={`${chipClass} max-w-full`}>
      {icon}
      <span className="min-w-0 text-left">
        {label && <span className="font-normal text-muted">{label}: </span>}
        {children}
        {summary && <span aria-hidden={summarySpoken ? 'true' : undefined} className="font-normal text-muted"> · {summary}</span>}
        {summarySpoken && <span className="sr-only">, {summarySpoken}</span>}
      </span>
      <ChevronDownIcon className="shrink-0 text-muted" />
    </button>
  );
}
