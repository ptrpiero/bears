import { useId, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { formatDecimal, formatPercent } from '../i18n/format';
import { intervalName, intervalShort } from '../i18n/labels';
import {
  bestDay,
  dailySeries,
  dayKey,
  dayPoints,
  intervalTotals,
  isEmptyHistory,
  keyToDate,
  practiceTotals,
  scorePercent,
  type StatsHistory,
} from '../logic/stats';
import { PRACTICES, type Practice } from '../logic/settings';
import ConfirmDialog from './ConfirmDialog';
import { MicIcon, SpeakerIcon, StarIcon } from './icons';
import Modal from './Modal';
import Segmented from './Segmented';
import { Card, Empty, GrowthChart, Tile } from './statsParts';

export type StatsDomain = 'intervals' | 'degrees';

interface StatsProps {
  /** When it was opened (null = closed): fixes "today" for the whole view. */
  openedAt: Date | null;
  history: StatsHistory;
  practice: Practice;
  /** Domain shown first; only meaningful with `functional`. */
  initialDomain?: StatsDomain;
  /**
   * The Degrees section, built by `App` (feature flag on): `content` is its body (tiles and cards) for the practice
   * chosen in the sheet, `practice` the one it opens on (the Degrees page's), `hasData` keeps the reset button
   * visible when only functional data exist. Absent: the sheet is intervals only.
   */
  functional?: { hasData: boolean; practice: Practice; content: (practice: Practice) => ReactNode };
  onReset: () => void;
  onClose: () => void;
}

/** The Listen / Sing switch of the sheet, under the domain switch in both domains. */
function PracticeSwitch({ name, value, onChange }: { name: string; value: Practice; onChange: (practice: Practice) => void }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t('start.practice')} className="flex rounded-xl bg-surface-2 p-1">
      {PRACTICES.map((p) => {
        const checked = p === value;
        return (
          <label
            key={p}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
              checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onChange(p)} />
            {p === 'sing' ? <MicIcon /> : <SpeakerIcon />}
            {t(`practice.${p}`)}
          </label>
        );
      })}
    </div>
  );
}

/**
 * Statistics sheet (header button). With the Degrees feature on, an "Intervals / Degrees" switch tops it and
 * the Degrees section is the `functional` slot (nothing of the functional domain is imported here; the two
 * domains are never merged). The Listen / Sing switch sits under it in both domains (designer §8, story #145): one
 * choice for the open sheet, starting on the practice of the domain shown first (Training's or the Degrees page's).
 * The intervals section is, per practice: totals, the best day, a 30-day cumulative chart of
 * points (the shared `GrowthChart` of `statsParts.tsx`: hand-made SVG, no chart library) and the score per interval, with directions summed. The reset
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
  const practice = chosen ?? (functional && initialDomain === 'degrees' ? functional.practice : initialPractice);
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

            <PracticeSwitch name={`${nameBase}-practice`} value={practice} onChange={setChosen} />

            {domain === 'degrees' ? (
              functional?.content(practice)
            ) : (
              <>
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
                    <GrowthChart series={series} label={(n) => t.plural(`stats.correct.${practice}`, n)} />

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
