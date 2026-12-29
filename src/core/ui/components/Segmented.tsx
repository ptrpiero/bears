import type { ReactNode } from 'react';
import { selectedClass } from './styles';

interface SegmentedProps<T extends string | number> {
  name: string;
  /** Accessible name of the group (makes it a `radiogroup`). */
  label?: string;
  describedBy?: string;
  value: T;
  options: readonly { id: T; label: ReactNode; ariaLabel?: string }[];
  onChange: (value: T) => void;
  /** `row` (default): one line of equal segments; `grid`: rows of two, for longer lists; `quiet`: short words in a line, without the pill. */
  layout?: 'row' | 'grid' | 'quiet';
  className?: string;
}

const LAYOUTS = {
  row: 'grid auto-cols-[minmax(min-content,1fr)] grid-flow-col gap-1 rounded-full border border-line bg-surface p-1',
  grid: 'grid grid-cols-2 gap-1 rounded-card border border-line bg-surface p-1 [&>:last-child:nth-child(odd)]:col-span-2',
  quiet: 'flex flex-wrap justify-center short-landscape:justify-start lg:justify-start [&>label]:min-w-11',
};

/**
 * Radio buttons drawn as a pill: the domain switch and Listen / Sing of the home, and the choices of the sheets. Forced
 * colours drop the fill and the ring of the chosen one: a border takes their place.
 */
export default function Segmented<T extends string | number>({
  name,
  label,
  describedBy,
  value,
  options,
  onChange,
  layout = 'row',
  className = '',
}: SegmentedProps<T>) {
  return (
    <div
      role={label ? 'radiogroup' : undefined}
      aria-label={label}
      aria-describedby={describedBy}
      className={`${LAYOUTS[layout]} ${className}`}
    >
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <label
            key={String(opt.id)}
            className={`flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 max-[22.5rem]:px-1 text-center text-[0.9375rem] leading-tight font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-text ${
              checked ? `${selectedClass} forced-colors:border-2 forced-colors:border-[Highlight]` : 'text-muted hover:bg-surface-2 hover:text-ink'
            }`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={checked}
              onChange={() => onChange(opt.id)}
              aria-label={opt.ariaLabel}
            />
            {opt.label}
          </label>
        );
      })}
    </div>
  );
}
