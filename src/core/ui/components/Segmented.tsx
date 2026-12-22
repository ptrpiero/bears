import type { ReactNode } from 'react';
import { selectedClass } from './styles';

interface SegmentedProps<T extends string | number> {
  name: string;
  /** Accessible name of the group (makes it a `radiogroup`). */
  label?: string;
  describedBy?: string;
  value: T;
  /** `lang`: BCP 47 tag of a label in another language than the UI's (e.g. a language's own name). */
  options: readonly { id: T; label: ReactNode; ariaLabel?: string; lang?: string }[];
  onChange: (value: T) => void;
  /** `row` (default): one line of equal segments; `grid`: rows of three (two on the narrowest phones), for longer lists. */
  layout?: 'row' | 'grid';
  className?: string;
}

/** Radio buttons drawn as a pill: the domain switch and Listen / Sing of the home, and the choices of the sheets. */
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
      className={`gap-1 border border-line bg-surface p-1 ${layout === 'grid' ? 'grid grid-cols-3 rounded-[1.625rem] max-[359px]:grid-cols-2' : 'grid auto-cols-fr grid-flow-col rounded-full'} ${className}`}
    >
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <label
            key={String(opt.id)}
            lang={opt.lang}
            className={`flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-center text-[0.9375rem] leading-tight font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-text ${
              checked ? selectedClass : 'text-muted hover:bg-surface-2 hover:text-ink'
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
