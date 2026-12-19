import type { ReactNode } from 'react';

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
}

/** Radio buttons drawn as a segmented control. */
export default function Segmented<T extends string | number>({
  name,
  label,
  describedBy,
  value,
  options,
  onChange,
  layout = 'row',
}: SegmentedProps<T>) {
  return (
    <div
      role={label ? 'radiogroup' : undefined}
      aria-label={label}
      aria-describedby={describedBy}
      className={`rounded-xl bg-surface-2 p-1 ${layout === 'grid' ? 'grid grid-cols-3 gap-1 max-[359px]:grid-cols-2' : 'flex'}`}
    >
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <label
            key={String(opt.id)}
            lang={opt.lang}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
              checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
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
