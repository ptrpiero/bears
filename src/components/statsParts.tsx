import { useId, useState, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { keyToDate } from '../logic/days';

/**
 * Building blocks of the statistics sheet, shared by the interval section (`Stats.tsx`) and the functional
 * one (`functional/components/FunctionalStats.tsx`): a titled card, a figure tile, the empty card text and the
 * 30-day `GrowthChart` (presentational: each domain feeds it its own per-day series and its own label for a
 * number of points, so the data of the two domains are never merged).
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

/** One day of a chart series: `points` of that day (not cumulative); `attempts` > 0 when practised. */
export interface ChartDay {
  key: string;
  attempts: number;
  points: number;
}

/* Internal size of the chart: the SVG stretches in width, the strokes stay 2px. */
const W = 300;
const H = 100;
const PAD_TOP = 6;

/**
 * 30-day cumulative chart (hand-made SVG in `accent-strong`) with its `sr-only` table of the practised days.
 * `series` has one entry per day, oldest first; `label` words a number of points ("4 correct", "4 stars").
 */
export function GrowthChart({ series, label }: { series: readonly ChartDay[]; label: (points: number) => string }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();
  const values = series.reduce<number[]>((acc, p) => [...acc, (acc.at(-1) ?? 0) + p.points], []);
  const total = values.at(-1) ?? 0;
  const practiced = series.some((p) => p.attempts > 0);
  const yMax = Math.max(total, 1);
  const last = series.length - 1;
  const xPct = (i: number) => (last > 0 ? (i / last) * 100 : 0);
  const yPct = (v: number) => 100 - (v / yMax) * (100 - (PAD_TOP / H) * 100);
  const points = values.map((v, i) => `${(xPct(i) / 100) * W},${(yPct(v) / 100) * H}`);
  const line = `M${points.join('L')}`;
  const area = `${line}L${W},${H}L0,${H}Z`;
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const dateLabel = (key: string) => fmt.format(keyToDate(key));

  function pick(e: PointerEvent<HTMLDivElement>): void {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setActive(Math.round(ratio * last));
  }

  const shown = active ?? last;
  const point = series[shown];

  return (
    <Card title={t('stats.month')}>
      {!practiced ? (
        <Empty />
      ) : (
        <>
          <p className="-mt-1 mb-2 flex flex-wrap items-baseline gap-x-2 tabular-nums" aria-hidden="true">
            <span className="font-display text-lg font-bold">{label(values[shown] ?? 0)}</span>
            {active !== null && point && (
              <span className="text-sm text-muted">{active === last ? t('stats.today') : dateLabel(point.key)}</span>
            )}
          </p>
          <div
            className="relative h-32 touch-none select-none"
            onPointerDown={pick}
            onPointerMove={pick}
            onPointerLeave={() => setActive(null)}
            onPointerCancel={() => setActive(null)}
            aria-hidden="true"
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <line x1={0} x2={W} y1={H} y2={H} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <path d={area} fill={`url(#${gradientId})`} />
              <path
                d={line}
                fill="none"
                stroke="var(--accent-strong)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {active !== null && (
              <span className="absolute inset-y-0 w-px bg-line" style={{ left: `${xPct(shown)}%` }} />
            )}
            <span
              className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-strong ring-2 ring-surface"
              style={{ left: `${xPct(shown)}%`, top: `${yPct(values[shown] ?? 0)}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden="true">
            <span>{dateLabel(series[0]!.key)}</span>
            <span>{t('stats.today')}</span>
          </div>
          <table className="sr-only">
            <caption>{t('stats.month')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('stats.day')}</th>
                <th scope="col">{t('stats.total')}</th>
              </tr>
            </thead>
            <tbody>
              {series.map((p, i) =>
                p.attempts > 0 ? (
                  <tr key={p.key}>
                    <th scope="row">{dateLabel(p.key)}</th>
                    <td>{label(values[i] ?? 0)}</td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        </>
      )}
    </Card>
  );
}
