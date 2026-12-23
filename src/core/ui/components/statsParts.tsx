import { useId, useState, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { cumulativePoints, keyToDate } from '../../../shared/logic/days';
import { cardClass } from './styles';

/**
 * Building blocks of the statistics sheet, shared by the interval section (`Stats.tsx`) and the functional
 * one (`features/functional/components/FunctionalStats.tsx`): a titled card, a figure tile, a row with
 * its bar, the empty card and the
 * 30-day `GrowthChart` (presentational: each domain feeds it its own per-day series and its own label for a
 * number of points, so the data of the two domains are never merged).
 */

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${cardClass} rounded-[1.625rem] px-4 py-3.5`}>
      <h3 className="mb-2 text-[1.0625rem] leading-tight font-extrabold">{title}</h3>
      {children}
    </section>
  );
}

export function Tile({
  label,
  value,
  extra,
}: {
  label: string;
  value: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className={`${cardClass} flex min-w-0 flex-col rounded-[1.375rem] px-3 pt-3 pb-2.5 max-[360px]:px-2`}>
      <span className="text-[1.75rem] leading-tight tracking-tight max-[360px]:text-2xl font-extrabold tabular-nums">{value}</span>
      <span className="text-xs leading-tight font-bold text-muted">{label}</span>
      {extra}
    </div>
  );
}

/** One item of a "By interval", "By degree" or "By chord" card: its name, a bar and the sample ("3 of 5"). */
export function ScoreRow({ name, spoken, pct, count, detail }: {
  name: string;
  /** What screen readers hear in place of the row. */
  spoken: string;
  /** Null when untried: an empty track. */
  pct: number | null;
  count: string;
  /** A line under the bar. */
  detail?: string;
}) {
  return (
    <li aria-label={spoken} className="grid min-h-8.5 grid-cols-[4rem_1fr_auto] items-center gap-x-2.5 text-[0.9375rem]">
      <span aria-hidden="true" className="truncate font-bold">{name}</span>
      <span aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-surface-2">
        {pct !== null && <span className="block h-full rounded-full bg-accent-strong" style={{ width: `${Math.max(pct, 2)}%` }} />}
      </span>
      <span aria-hidden="true" className="min-w-17 text-right text-sm font-extrabold whitespace-nowrap tabular-nums">{count}</span>
      {detail && <span aria-hidden="true" className="col-span-2 col-start-2 min-w-0 pb-1.5 text-xs text-muted">{detail}</span>}
    </li>
  );
}

export function Empty() {
  const { t } = useI18n();
  return <p className={`${cardClass} rounded-[1.625rem] px-4 py-8 text-center text-sm text-muted`}>{t('stats.empty')}</p>;
}

/** One day of a chart series: `points` of that day (not cumulative); `attempts` > 0 when practised. */
export interface ChartDay {
  key: string;
  attempts: number;
  points: number;
}

const MIN_CHART_DAYS = 2;

/* Internal size of the chart: the SVG stretches in width, the strokes keep their width. */
const W = 300;
const H = 100;
const PAD_TOP = 6;

/**
 * 30-day cumulative chart (hand-made SVG in `accent-strong`) with its `sr-only` table of the practised days.
 * Shown from `MIN_CHART_DAYS` practised days: one point is not a trend. `series` has one entry per day, oldest first; `label` words a number of points ("4 correct", "4 stars").
 */
export function GrowthChart(props: { series: readonly ChartDay[]; label: (points: number) => string }) {
  return props.series.filter((day) => day.attempts > 0).length >= MIN_CHART_DAYS ? <Chart {...props} /> : null;
}

function Chart({ series, label }: { series: readonly ChartDay[]; label: (points: number) => string }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();
  const values = cumulativePoints(series);
  const total = values.at(-1) ?? 0;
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
      <>
          <p className="mb-2 flex flex-wrap items-baseline gap-x-2 tabular-nums" aria-hidden="true">
            <span className="text-lg font-extrabold">{label(values[shown] ?? 0)}</span>
            {active !== null && point && (
              <span className="text-sm text-muted">{active === last ? t('stats.today') : dateLabel(point.key)}</span>
            )}
          </p>
          <div
            className="relative h-32 touch-pan-y select-none"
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
                strokeWidth={4}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {active !== null && (
              <span className="absolute inset-y-0 w-px bg-line" style={{ left: `${xPct(shown)}%` }} />
            )}
            <span
              className="absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-accent-strong"
              style={{ left: `${xPct(shown)}%`, top: `${yPct(values[shown] ?? 0)}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden="true">
            <span>{dateLabel(series[0]!.key)}</span>
            <span>{t('stats.today')}</span>
          </div>
          {/* A table keeps its height when visually hidden: the box around it does not. */}
          <div className="sr-only"><table>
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
          </table></div>
      </>
    </Card>
  );
}
