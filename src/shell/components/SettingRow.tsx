import type { ReactNode } from 'react';
import { cardClass } from '../../core/ui/components/styles';

/** A group of settings: a small heading over a card of rows. */
export function SettingGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="px-1.5 pb-1.5 text-sm text-muted">{title}</h3>
      <div className={`${cardClass} divide-y divide-line`}>{children}</div>
    </section>
  );
}

/** One setting: its name with the control beside it or, when it needs the width (`wide`), under it. The control names itself. */
export function SettingRow({ label, wide = false, children }: { label: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`gap-x-4 gap-y-2 px-4 py-1.5 ${wide ? 'flex flex-col py-3' : 'flex min-h-14 flex-wrap items-center justify-between'}`}>
      <div className="text-[0.9375rem] leading-tight">{label}</div>
      {children}
    </div>
  );
}
