import { useId, useState, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { formatDecimal, formatPercent } from '../i18n/format';
import { intervalName, intervalShort } from '../i18n/labels';
import {
  bestDay,
  cumulativePoints,
  dailySeries,
  dayKey,
  dayPoints,
  intervalTotals,
  isEmptyHistory,
  keyToDate,
  practiceTotals,
  scorePercent,
  type DayPoint,
  type StatsHistory,
} from '../logic/stats';
import { PRACTICES, type Practice } from '../logic/settings';
import ConfirmDialog from './ConfirmDialog';
import { MicIcon, SpeakerIcon, StarIcon } from './icons';
import Modal from './Modal';
import Segmented from './Segmented';
import { Card, Empty, Tile } from './statsParts';

export type StatsDomain = 'intervals' | 'degrees';

interface StatsProps {
  /** When it was opened (null = closed): fixes "today" for the whole view. */
  openedAt: Date | null;
  history: StatsHistory;
  practice: Practice;
  /** Domain shown first; only meaningful with `functional`. */
  initialDomain?: StatsDomain;
  /**
   * The Degrees section, built by `App` (feature flag on): `content` is its body (tiles and cards), `hasData`
   * keeps the reset button visible when only functional data exist. Absent: the sheet is intervals only.
   */
  functional?: { hasData: boolean; content: ReactNode };
  onReset: () => void;
  onClose: () => void;
}

/**
 * Statistics sheet (header button). With the Degrees feature on, an "Intervals / Degrees" switch tops it and
 * the Degrees section is the `functional` slot (nothing of the functional domain is imported here; the two
 * domains are never merged). The intervals section is, per practice: totals, the best day, a 30-day cumulative chart of
 * points (hand-made SVG, no chart library) and the score per interval, with directions summed. The reset
 * button shows when either domain has data and sits behind `ConfirmDialog`; it clears statistics and adaptive
 * scores, never the settings.
 */
export default function Stats({
  openedAt,
  history,
  practice: initialPractice,
  initialDomain = 'intervals',
  functional,
  onReset,
  onClose,
}: StatsProps) {
  const { t, language, locale } = useI18n();
  const nameBase = useId();
  const [chosen, setChosen] = useState<Practice | null>(null);
  const [chosenDomain, setChosenDomain] = useState<StatsDomain | null>(null);
  const [confirming, setConfirming] = useState(false);
  const open = openedAt !== null;

  function close(): void {
    setChosen(null);
    setChosenDomain(null);
    setConfirming(false);
    onClose();
  }

  const domain: StatsDomain = functional ? (chosenDomain ?? initialDomain) : 'intervals';
  const practice = chosen ?? initialPractice;
  const today = openedAt ?? new Date(0);
  // Record of the practice: the day with the most points; highlighted when today matches it.
  const best = bestDay(history, practice);
  const todayPoints = dayPoints(history, practice, today);
  const bestDate =
    best === null
      ? null
      : best.key === dayKey(today)
        ? t('stats.today')
        : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(keyToDate(best.key));
  const totals = practiceTotals(history, practice);
  // Listening: right answers; singing: stars out of the maximum (3 per round).
  const score = scorePercent(totals);
  const series = dailySeries(history, practice, today);
  const byInterval = intervalTotals(history, practice);
  const empty = isEmptyHistory(history);

  return (
    <>
      <Modal
        open={open}
        variant="panel"
        title={t('stats.title')}
        closeLabel={t('stats.close')}
        onClose={close}
        className="h-[92dvh] max-h-none sm:h-[min(92dvh,48rem)]"
      >
        {open && (
          <div className="space-y-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-5">
            {functional && (
              <Segmented
                name={`${nameBase}-domain`}
                label={t('stats.section')}
                value={domain}
                options={[
                  { id: 'intervals', label: t('stats.section.intervals') },
                  { id: 'degrees', label: t('stats.section.degrees') },
                ]}
                onChange={setChosenDomain}
              />
            )}

            {domain === 'degrees' ? (
              functional?.content
            ) : (
              <>
                <div role="radiogroup" aria-label={t('start.practice')} className="flex rounded-xl bg-surface-2 p-1">
                  {PRACTICES.map((p) => {
                    const checked = p === practice;
                    return (
                      <label
                        key={p}
                        className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
                          checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${nameBase}-practice`}
                          className="sr-only"
                          checked={checked}
                          onChange={() => setChosen(p)}
                        />
                        {p === 'sing' ? <MicIcon /> : <SpeakerIcon />}
                        {t(`practice.${p}`)}
                      </label>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <Tile label={t('stats.answers')} value={formatDecimal(language, totals.attempts, 0)} />
                  <Tile
                    label={t(practice === 'sing' ? 'stats.score' : 'stats.accuracy')}
                    value={score === null ? '–' : formatPercent(language, score)}
                  />
                  <Tile
                    label={t('stats.bestDay')}
                    value={
                      best === null ? (
                        '–'
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1" aria-hidden="true">
                            {formatDecimal(language, best.points, 0)}
                            {practice === 'sing' && <StarIcon filled className="text-lg text-secondary" />}
                          </span>
                          <span className="sr-only">
                            {t.plural(`stats.correct.${practice}`, best.points)}
                          </span>
                        </>
                      )
                    }
                    extra={
                      bestDate && (
                        <span className={`truncate text-xs ${todayPoints === best?.points ? 'font-semibold text-secondary-text' : 'text-muted'}`}>
                          {bestDate}
                        </span>
                      )
                    }
                    highlight={best !== null && todayPoints === best.points}
                  />
                </div>

                {totals.attempts === 0 ? (
                  <section className="rounded-2xl border border-line bg-surface">
                    <Empty />
                  </section>
                ) : (
                  <>
                    <GrowthChart series={series} practice={practice} />

                    <Card title={t('stats.byInterval')}>
                      <ul className="space-y-2.5">
                        {byInterval.map((row) => {
                          const pct = scorePercent(row) ?? 0;
                          return (
                            <li
                              key={row.id}
                              className="grid grid-cols-[4.5rem_1fr_2.75rem] items-center gap-3 text-sm"
                              aria-label={
                                practice === 'sing'
                                  ? t('stats.intervalValue.sing', {
                                      name: intervalName(t, row.id),
                                      points: row.points,
                                      max: row.maxPoints,
                                    })
                                  : t('stats.intervalValue', {
                                      name: intervalName(t, row.id),
                                      correct: row.correct,
                                      n: row.attempts,
                                    })
                              }
                            >
                              <span aria-hidden="true" className="truncate font-medium">
                                {intervalShort(t, row.id)}
                              </span>
                              <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                                <span
                                  className="block h-full rounded-full bg-accent-strong"
                                  style={{ width: `${Math.max(pct, 2)}%` }}
                                />
                              </span>
                              <span aria-hidden="true" className="text-right font-semibold tabular-nums">
                                {formatPercent(language, pct)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </Card>
                  </>
                )}
              </>
            )}

            {(!empty || functional?.hasData) && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  aria-haspopup="dialog"
                  className="min-h-11 rounded-xl px-4 text-sm font-semibold text-danger hover:bg-danger-soft"
                >
                  {t('stats.reset')}
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={open && confirming}
        title={t('stats.resetConfirm')}
        confirmLabel={t('stats.resetAccept')}
        cancelLabel={t('stats.resetCancel')}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onReset();
        }}
      />
    </>
  );
}

/* Internal size of the chart: the SVG stretches in width, the strokes stay 2px. */
const W = 300;
const H = 100;
const PAD_TOP = 6;

function GrowthChart({ series, practice }: { series: readonly DayPoint[]; practice: Practice }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const values = cumulativePoints(series);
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
  const correctLabel = (n: number) => t.plural(`stats.correct.${practice}`, n);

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
            <span className="font-display text-lg font-bold">{correctLabel(values[shown] ?? 0)}</span>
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
                <linearGradient id="stats-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <line x1={0} x2={W} y1={H} y2={H} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <path d={area} fill="url(#stats-area)" />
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
                    <td>{correctLabel(values[i] ?? 0)}</td>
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
