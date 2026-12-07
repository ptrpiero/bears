import type { ReactNode } from 'react';

interface SegmentedProps<T extends string | number> {
  name: string;
  value: T;
  options: readonly { id: T; label: ReactNode; ariaLabel?: string }[];
  onChange: (value: T) => void;
}

/** Radio buttons drawn as a segmented control. */
export default function Segmented<T extends string | number>({ name, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex rounded-xl bg-surface-2 p-1">
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <label
            key={String(opt.id)}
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
