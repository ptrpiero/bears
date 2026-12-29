import { useId, useState, type ReactNode } from 'react';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.stats';
import { formatDecimal, formatPercent } from '../../../core/i18n/format';
import { intervalName, intervalShort, levelLabel } from '../../../core/i18n/labels';
import {
  CONFUSED_MIN,
  TREND_THRESHOLD,
  confusedWith,
  driftOf,
  bestDay,
  dailySeries,
  dayKey,
  intervalTotals,
  levelTrend,
  topConfusion,
  isEmptyHistory,
  keyToDate,
  practiceTotals,
  perDirectionTotals,
  UNKNOWN_DIRECTION,
  scorePercent,
  type StatsHistory,
} from '../../../core/intervals/logic/stats';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { PRACTICES, type Practice } from '../../../core/settings/logic/settings';
import ConfirmDialog from './ConfirmDialog';
import { HeadphonesIcon, MicIcon, PlayIcon } from '../../../core/ui/components/icons';
import { StarIcon } from '../../../core/ui/components/viewIcons';
import Modal from '../../../core/ui/components/Modal';
import { DIRECTIONS, type Direction } from '../../../core/intervals/logic/modes';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import Segmented from '../../../core/ui/components/Segmented';
import { Card, Empty, GrowthChart, ScoreRow, Tile } from '../../../core/ui/components/statsParts';

export type StatsDomain = 'intervals' | 'degrees';

interface StatsProps {
  /** When it was opened (null = closed): fixes "today" for the whole view. */
  openedAt: Date | null;
  history: StatsHistory;
  practice: Practice;
  /** Domain shown first. */
  initialDomain?: StatsDomain;
  /**
   * The Degrees section, built by `App`: `content` is its body (tiles and cards) for the practice
   * chosen in the sheet, `practice` the one it opens on (the Degrees page's), `hasData` keeps the reset button
   * visible when only functional data exist.
   */
  functional: { hasData: boolean; practice: Practice; content: (practice: Practice) => ReactNode };
  /** Voice has days to clear: nothing here shows them, but the reset clears them too. */
  hasVoiceData?: boolean;
  /** Starts a set on the pair mixed up most. */
  onPractisePair: (pair: readonly [IntervalId, IntervalId]) => void;
  onReset: () => void;
  onClose: () => void;
}

/**
 * Statistics sheet (header button). An "In key / Intervals" switch tops it and
 * the Degrees section is the `functional` slot (nothing of the functional domain is imported here; the two
 * domains are never merged). The Listen / Sing switch sits under it in both domains (designer §8, story #145): one
 * choice for the open sheet, starting on the practice of the domain shown first (Training's or the Degrees page's).
 * The intervals section is, per practice: totals and the most in a day; in Listen, what to do next (the pair mixed up
 * most, to practise) and the latest answers against the ones before them at the same level (`levelTrend`); then the
 * 30-day chart of points (`GrowthChart` of `statsParts.tsx`) and the score per interval with its sample and an optional
 * direction filter. The reset button shows when either domain or Voice has data and sits behind `ConfirmDialog`; it
 * clears statistics, adaptive scores and Voice's days, never the settings.
 */
export default function Stats({
  openedAt,
  history,
  practice: initialPractice,
  initialDomain = 'degrees',
  functional,
  hasVoiceData = false,
  onPractisePair,
  onReset,
  onClose,
}: StatsProps) {
  const { t, language, locale } = useI18n();
  const nameBase = useId();
  const [chosen, setChosen] = useState<Practice | null>(null);
  const [chosenDomain, setChosenDomain] = useState<StatsDomain | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [direction, setDirection] = useState<Direction | 'all'>('all');
  const open = openedAt !== null;

  function close(): void {
    setChosen(null);
    setChosenDomain(null);
    setConfirming(false);
    setDirection('all');
    onClose();
  }

  const domain: StatsDomain = chosenDomain ?? initialDomain;
  const practice = chosen ?? (initialDomain === 'degrees' ? functional.practice : initialPractice);
  const today = openedAt ?? new Date(0);
  // The day with the most points: a volume, not a better performance, so it stays neutral.
  const best = bestDay(history, practice);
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
  const directionTotals = perDirectionTotals(history, practice);
  const directions = DIRECTIONS.filter(id => directionTotals[id].attempts > 0);
  const showDirections = directions.length + Number(directionTotals[UNKNOWN_DIRECTION].attempts > 0) > 1;
  const selectedDirection = showDirections && direction !== 'all' && directions.includes(direction) ? direction : 'all';
  const byInterval = intervalTotals(history, practice, selectedDirection === 'all' ? undefined : selectedDirection);
  const pair = practice === 'choose' ? topConfusion(history) : null;
  const trend = practice === 'choose' ? levelTrend(history.recent) : null;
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
          <div className="space-y-3.5 px-4 pt-1 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-5">
            <Segmented
              name={`${nameBase}-domain`}
              label={t('stats.section')}
              value={domain}
              options={[
                { id: 'degrees', label: t('stats.section.degrees') },
                { id: 'intervals', label: t('stats.section.intervals') },
              ]}
              onChange={setChosenDomain}
            />

            <Segmented
              name={`${nameBase}-practice`}
              label={t('start.practice')}
              value={practice}
              options={PRACTICES.map((id) => ({ id, label: <>{id === 'sing' ? <MicIcon /> : <HeadphonesIcon />} {t(`practice.${id}`)}</> }))}
              onChange={setChosen}
            />

            {domain === 'degrees' ? (
              functional.content(practice)
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2.5">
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
                        <span className="truncate text-xs text-muted">{bestDate}</span>
                      )
                    }
                  />
                </div>

                {totals.attempts === 0 ? (
                  <Empty />
                ) : (
                  <>
                    {pair && (
                      <Card title={t('stats.mixedUp')}>
                        <p className="mb-2.5 text-2xl leading-tight font-extrabold">
                          {intervalShort(t, pair[0])} <span className="text-lg text-muted">{t('stats.with')}</span> {intervalShort(t, pair[1])}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            close();
                            onPractisePair(pair);
                          }}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent-soft px-4 text-[0.9375rem] font-bold text-accent-text transition hover:brightness-95"
                        >
                          <PlayIcon /> {t('set.review', { a: intervalShort(t, pair[0]), b: intervalShort(t, pair[1]) })}
                        </button>
                      </Card>
                    )}
                    {trend && (
                      <Card title={t('stats.sameLevel', { level: levelLabel(t, trend.level) })}>
                        <dl className="grid grid-cols-2 gap-2">
                          {([['stats.before', trend.before], ['stats.latest', trend.latest]] as const).map(([key, value]) => (
                            <div key={key} className="flex flex-col-reverse">
                              <dt className="text-xs text-muted">{t(key, { n: trend.n })}</dt>
                              <dd className="text-2xl font-extrabold tabular-nums">{formatPercent(language, value)}</dd>
                            </div>
                          ))}
                        </dl>
                      </Card>
                    )}
                    <GrowthChart series={series} label={(n) => t.plural(`stats.correct.${practice}`, n)} />
                    <Card title={t('stats.byInterval')}>
                      {showDirections && (
                        <div className="mb-3">
                          <Segmented<Direction | 'all'>
                            name={`${nameBase}-direction`}
                            label={t('start.direction')}
                            value={selectedDirection}
                            options={[
                              { id: 'all', label: t('stats.direction.all') },
                              ...directions.map(id => ({ id, label: <ModeIcon mode={id} />, ariaLabel: t(`mode.${id}`) })),
                            ]}
                            onChange={setDirection}
                          />
                        </div>
                      )}
                      <ul>
                        {byInterval.map((row) => {
                          const pct = scorePercent(row) ?? 0;
                          const name = intervalName(t, row.id);
                          const label = practice === 'sing'
                            ? t('stats.intervalValue.sing', { name, points: row.points, max: row.maxPoints })
                            : t('stats.intervalValue', { name, correct: row.correct, n: row.attempts });
                          let detail = '';
                          let spoken = '';
                          if (selectedDirection === 'all' && practice === 'choose') {
                            const other = confusedWith(history, row.id, 1)[0];
                            if (other && other.count >= CONFUSED_MIN) {
                              detail = t('stats.confused', { name: intervalShort(t, other.id) });
                              spoken = t('stats.confused', { name: intervalName(t, other.id) });
                            }
                          } else if (selectedDirection === 'all') {
                            const drift = driftOf(history, row.id);
                            if (drift && Math.abs(drift.mean) >= TREND_THRESHOLD) {
                              const trend = t(drift.mean < 0 ? 'stats.trend.flat' : 'stats.trend.sharp');
                              const value = (drift.mean < 0 ? '−' : '+') + formatDecimal(language, Math.abs(drift.mean), 0);
                              const cents = t('sing.cents', { value });
                              detail = `${trend} · ${cents}`;
                              spoken = `${trend}, ${cents}`;
                            }
                          }
                          return (
                            <ScoreRow
                              key={row.id}
                              name={intervalShort(t, row.id)}
                              spoken={spoken ? `${label}. ${spoken}.` : label}
                              pct={pct}
                              count={t('stats.of', { correct: formatDecimal(language, row.points, 0), n: formatDecimal(language, row.maxPoints, 0) }) + (practice === 'sing' ? ' ★' : '')}
                              detail={detail}
                            />
                          );
                        })}
                      </ul>
                    </Card>
                  </>
                )}
              </>
            )}

            <div className="flex flex-col items-center text-center">
              <p className="text-xs text-muted">{t('stats.local')}</p>
              {(!empty || functional.hasData || hasVoiceData) && (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  aria-haspopup="dialog"
                  className="min-h-11 rounded-full px-4 text-sm font-bold text-danger hover:bg-danger-soft"
                >
                  {t('stats.reset')}
                </button>
              )}
            </div>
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
