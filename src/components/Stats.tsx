import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';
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
import type { Practice } from '../storage';
import ConfirmDialog from './ConfirmDialog';
import { CrossIcon, MicIcon, SpeakerIcon, StarIcon } from './icons';

interface StatsProps {
  /** When it was opened (null = closed): fixes "today" for the whole view. */
  openedAt: Date | null;
  history: StatsHistory;
  practice: Practice;
  onReset: () => void;
  onClose: () => void;
}

const PRACTICE_IDS: readonly Practice[] = ['choose', 'sing'];

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h3 className="mb-3 text-xs font-bold tracking-widest text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Tile({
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
      className={`relative flex min-w-0 flex-col rounded-2xl border px-3 py-3 ${
        highlight ? 'border-secondary/40 bg-secondary-soft' : 'border-line bg-surface'
      }`}
    >
      <span className="font-display text-2xl leading-tight font-bold tabular-nums">{value}</span>
      <span className="text-xs leading-tight font-medium text-muted">{label}</span>
      {extra}
    </div>
  );
}

function Empty() {
  const { t } = useI18n();
  return <p className="py-6 text-center text-sm text-muted">{t('stats.empty')}</p>;
}

/**
 * Statistics sheet (header button), per practice: totals, the best day, a 30-day cumulative chart of
 * points (hand-made SVG, no chart library) and the score per interval, with directions summed. The reset
 * sits behind `ConfirmDialog` and clears statistics and adaptive scores, never the settings.
 */
export default function Stats({ openedAt, history, practice: initialPractice, onReset, onClose }: StatsProps) {
  const { t, language } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const nameBase = useId();
  const [chosen, setChosen] = useState<Practice | null>(null);
  const [confirming, setConfirming] = useState(false);
  const open = openedAt !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function close(): void {
    setChosen(null);
    setConfirming(false);
    onClose();
  }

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
        : new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(keyToDate(best.key));
  const totals = practiceTotals(history, practice);
  // Listening: right answers; singing: stars out of the maximum (3 per round).
  const score = scorePercent(totals);
  const series = dailySeries(history, practice, today);
  const byInterval = intervalTotals(history, practice);
  const empty = isEmptyHistory(history);

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="m-0 mt-auto h-[92dvh] max-h-none w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-bg p-0 text-ink sm:m-auto sm:h-[min(92dvh,48rem)] sm:max-w-lg sm:rounded-3xl lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-dvh lg:max-w-md lg:rounded-none lg:rounded-l-3xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-5 py-3 backdrop-blur">
          <h2 id={titleId} className="font-display text-xl font-bold">
            {t('stats.title')}
          </h2>
          <button
            type="button"
            onClick={close}
            className="grid size-12 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink"
            aria-label={t('stats.close')}
          >
            <CrossIcon />
          </button>
        </div>

        {open && (
          <div className="space-y-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-5">
            <div role="radiogroup" aria-label={t('start.practice')} className="flex rounded-xl bg-surface-2 p-1">
              {PRACTICE_IDS.map((p) => {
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
              <Tile label={t('stats.answers')} value={totals.attempts} />
              <Tile
                label={t(practice === 'sing' ? 'stats.score' : 'stats.accuracy')}
                value={score === null ? '–' : `${score}%`}
              />
              <Tile
                label={t('stats.bestDay')}
                value={
                  best === null ? (
                    '–'
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        {best.points}
                        {practice === 'sing' && <StarIcon filled className="text-lg text-secondary" />}
                      </span>
                      <span className="sr-only">
                        {t(best.points === 1 ? `stats.correct.${practice}.one` : `stats.correct.${practice}`, {
                          n: best.points,
                        })}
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
                            {pct}%
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </>
            )}

            {!empty && (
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
      </dialog>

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
  const { t, language } = useI18n();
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
  const fmt = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' });
  const dateLabel = (key: string) => fmt.format(keyToDate(key));
  const correctLabel = (n: number) =>
    t(n === 1 ? `stats.correct.${practice}.one` : `stats.correct.${practice}`, { n });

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
