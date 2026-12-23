import { useId, type ReactNode } from 'react';
import { ChevronDownIcon } from '../../core/ui/components/icons';
import { cardClass, chipClass } from '../../core/ui/components/styles';

/** A group of settings: a small heading over a card of rows. */
export function SettingGroup({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId}>
      <h3 id={titleId} className="px-1.5 pb-1.5 text-sm text-muted">{title}</h3>
      <div className={`${cardClass} divide-y divide-line`}>{children}</div>
    </div>
  );
}

/**
 * One setting: its name with the control beside it, or under it when it needs the width (`wide`) or does not fit. The
 * control names itself. `help` is a line under the name.
 */
export function SettingRow({ label, help, wide = false, children }: { label: ReactNode; help?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`gap-x-4 gap-y-2 px-4 ${wide ? 'flex flex-col pt-3 pb-3.5' : 'flex min-h-14 flex-wrap items-center justify-between gap-y-0! py-1 has-[.slider]:pb-1'}`}>
      <div className={`leading-tight ${wide ? '' : 'py-2'}`}>{label}{help}</div>
      {children}
    </div>
  );
}

/** A choice too long for a row of segments: the system's own list behind a chip that shows the current value. */
export function ChipSelect<T extends string>({ label, icon, value, options, onChange }: {
  label: string;
  icon?: ReactNode;
  value: T;
  /** `lang`: BCP 47 tag of a label in another language than the UI's. */
  options: readonly { id: T; label: string; lang?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <span className="relative inline-flex max-w-full items-center">
      {icon && <span className="pointer-events-none absolute left-3.5 text-lg text-accent-text">{icon}</span>}
      {/* 16 px: iOS zooms the page when a smaller select takes the focus. */}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(options.find(({ id }) => id === event.target.value)?.id ?? value)}
        className={`${chipClass} field-sizing-content max-w-full appearance-none truncate pr-9 text-base ${icon ? 'pl-10' : ''}`}
      >
        {options.map((option) => <option key={option.id} value={option.id} lang={option.lang}>{option.label}</option>)}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-3.5 text-muted" />
    </span>
  );
}
