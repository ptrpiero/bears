import type { ReactNode } from 'react';
import { useI18n } from '../i18n';

/**
 * Building blocks of the statistics sheet, shared by the interval section (`Stats.tsx`) and the functional
 * one (`functional/components/FunctionalStats.tsx`): a titled card, a figure tile and the empty card text.
 */

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h3 className="mb-3 text-xs font-bold tracking-widest text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

export function Tile({
  label,
  value,
  extra,
  highlight = false,
}: {
  label: string;
  value: ReactNode;
  extra?: ReactNode;
  /** Discreet recognition (secondary colour), e.g. today matches the record. */
  highlight?: boolean;
}) {
  return (
    <div
      className={`relative flex min-w-0 flex-col rounded-2xl border px-3 py-3 max-[360px]:px-2 ${
        highlight ? 'border-secondary/40 bg-secondary-soft' : 'border-line bg-surface'
      }`}
    >
      <span className="font-display text-2xl leading-tight font-bold tabular-nums">{value}</span>
      <span className="text-xs leading-tight font-medium text-muted">{label}</span>
      {extra}
    </div>
  );
}

export function Empty() {
  const { t } = useI18n();
  return <p className="py-6 text-center text-sm text-muted">{t('stats.empty')}</p>;
}
