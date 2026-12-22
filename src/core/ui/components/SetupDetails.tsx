import type { ReactNode } from 'react';
import { ChevronDownIcon } from './icons';
import { chipClass } from './styles';

/**
 * Classes of a Start screen's section (Training and Degrees): the practice cards, the Start circle, then `SetupDetails`;
 * side by side in short landscape, with Start in the middle.
 */
export const setupSection =
  'mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-6 text-center short-portrait:justify-center-safe short-portrait:gap-4 short-portrait:py-3 tiny-portrait:gap-3 short-landscape:max-w-2xl short-landscape:flex-row short-landscape:gap-8 short-landscape:py-2 short-landscape:max-[43rem]:gap-5 short-landscape:max-[40rem]:gap-4 short-landscape:max-[40rem]:py-1';

/** Under Start: what the chosen exercise asks, as its caption, and the settings to change. */
export function SetupDetails({ goal, children }: { goal: string; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col items-center gap-3 short-portrait:gap-2 short-landscape:w-72 short-landscape:gap-2">
      {/* Two lines kept, so the controls below stay put when the sentence changes. The shortest screens have room for the controls only. */}
      <p className="flex min-h-10 max-w-xs items-center text-sm leading-5 text-balance text-muted short-landscape:[@media(height<22rem)]:hidden">{goal}</p>
      {children}
    </div>
  );
}

/** A setting that opens a sheet, shown by its value alone. `label` names the setting to screen readers when the value would not. */
export function SetupChip({ label, icon, onClick, children }: {
  label?: string;
  icon?: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog" className={`${chipClass} max-w-full`}>
      {icon}
      <span className="min-w-0 text-left">
        {label && <span className="sr-only">{label}: </span>}
        {children}
      </span>
      <ChevronDownIcon className="-mr-1 shrink-0 text-muted" />
    </button>
  );
}
