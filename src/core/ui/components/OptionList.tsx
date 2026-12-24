import { useId, type ReactNode } from 'react';
import { CheckIcon } from './viewIcons';
import { selectedClass } from './styles';

export interface ListOption {
  value: string;
  label: string;
  hint?: string;
  /** What a screen reader says instead of `hint` (e.g. "flat 3" for "♭3"); the visible hint is then hidden from it. */
  hintSpoken?: string;
  /** A second line under the hint (what the next level needs). */
  note?: string;
  icon?: ReactNode;
}

interface OptionListProps {
  /** Names the group: shown above it. */
  title: string;
  value: string;
  options: readonly ListOption[];
  onSelect: (value: string) => void;
}

/** A titled single-choice list of a sheet: one row per option, with a hint and, where it helps, a note. Every pick applies at once. */
export default function OptionList({ title, value, options, onSelect }: OptionListProps) {
  const titleId = useId();
  const name = useId();
  return (
    <section>
      <h3 id={titleId} className="px-1 pb-1.5 text-sm font-bold text-muted">{title}</h3>
      <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-1">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-button px-3 transition-colors short-landscape:min-h-11 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-text ${o.note ? 'py-2' : ''} ${
                checked ? selectedClass : 'hover:bg-surface-2'
              }`}
            >
              <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onSelect(o.value)} />
              {o.icon && <span className="shrink-0 text-lg">{o.icon}</span>}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-base font-bold">{o.label}</span>
                {o.hint && <span className="sr-only">, </span>}
                {o.hint && (
                  <span aria-hidden={o.hintSpoken ? 'true' : undefined} className={`text-sm ${checked ? '' : 'text-muted'}`}>
                    {o.hint}
                  </span>
                )}
                {o.hintSpoken && <span className="sr-only">{o.hintSpoken}</span>}
                {o.note && <><span className="sr-only">. </span><span className="text-sm font-bold">{o.note}</span></>}
              </span>
              {checked && <CheckIcon className="shrink-0 text-xl" />}
            </label>
          );
        })}
      </div>
    </section>
  );
}
