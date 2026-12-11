import { useI18n } from '../../i18n';
import { formatDecimal, formatPercent } from '../../i18n/format';
import { dayKey, keyToDate } from '../../logic/days';
import { MAX_POINTS } from '../../logic/points';
import type { Practice } from '../../logic/settings';
import { Card, Empty, GrowthChart, Tile } from '../../components/statsParts';
import { StarIcon } from '../../components/icons';
import type { FunctionalData } from '../logic/data';
import { CHROMATIC_DEGREES, degreeSymbol, MODE_DEGREES, MODES, type DegreeId, type Mode } from '../logic/degrees';
import { useDegreeName } from './useDegreeName';
import { bestDay, dailySeries, dayPoints, perDegree, totals, type BestDay, type DayPoint } from '../logic/stats';
import { emptySung, sungBestDay, sungDailySeries, sungDayPoints, sungPerDegree, sungTotals } from '../logic/sung';

/** One degree's score: what the bar and the percentage show, and its accessible value (null: untried). */
interface DegreeScore {
  pct: number;
  value: (name: string) => string;
}

/** What the section shows of one practice, whatever its tallies. */
interface PracticeView {
  /** Questions answered (Listen) or rounds sung (Sing). */
  count: number;
  /** Right answers out of the answers (Listen), stars out of the maximum (Sing); null without any. */
  score: number | null;
  best: BestDay | null;
  todayPoints: number;
  series: DayPoint[];
  byDegree: (mode: Mode) => Partial<Record<DegreeId, DegreeScore>>;
}

const percent = (part: number, whole: number) => (part / whole) * 100;

interface FunctionalStatsProps {
  data: Pick<FunctionalData, 'history' | 'sung'>;
  /** The practice chosen in the sheet's Listen / Sing switch. */
  practice: Practice;
  /** When the sheet was opened: fixes "today" for the best-day highlight. */
  today: Date;
}

/**
 * The Degrees section of the Stats sheet (decision D13), for the practice of the sheet's Listen / Sing switch (story
 * #145; the sung rounds are their own data, `sung.ts`, never merged with the answers): tiles Questions, Accuracy (Sing:
 * Score, the stars out of the maximum) and Best day (Sing: stars), and the "By degree" card per mode with results, one
 * row per degree in scale (pitch) order, never sorted by score: the mode's own degrees (the seven of major, the eight of
 * the composite minor) always, plus each chromatic degree of levels 7–8 (`b2 b3 #4 b6 b7` in major) once it has results,
 * so a major-only user never sees five empty rows. An untried degree shows "–" and an empty track. No weakness colours:
 * the bars are `accent-strong` like the interval ones. Between the tiles and the card sits the shared 30-day
 * `GrowthChart` of the right answers (Sing: stars) per day, worded like the interval charts. Built by `App` and handed
 * to `Stats` as its functional section, so `Stats.tsx` imports no functional logic; the data are never merged with the
 * intervals'.
 */
export default function FunctionalStats({ data, practice, today }: FunctionalStatsProps) {
  const { t, language, locale } = useI18n();
  const degreeName = useDegreeName();
  const num = (n: number) => formatDecimal(language, n, 0);
  const view = practice === 'sing' ? singView(data, today, t, num) : chooseView(data, today, t, num);
  const { best } = view;
  // Like the intervals: highlighted when today's points equal the record (also a tie with an earlier day).
  const isToday = best !== null && view.todayPoints === best.points;
  const bestDate =
    best === null
      ? null
      : best.key === dayKey(today)
        ? t('stats.today')
        : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(keyToDate(best.key));
  // One "By degree" card per mode with results (major first); the plain title while only major has any.
  const byMode = { major: view.byDegree('major'), minor: view.byDegree('minor') };
  const modes = MODES.filter((mode) => Object.keys(byMode[mode]).length > 0);
  const pointsLabel = (n: number) => t.plural(`stats.correct.${practice}`, n);

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Tile label={t('stats.answers')} value={num(view.count)} />
        <Tile
          label={t(practice === 'sing' ? 'stats.score' : 'stats.accuracy')}
          value={view.score === null ? '–' : formatPercent(language, view.score)}
        />
        <Tile
          label={t('stats.bestDay')}
          value={
            best === null ? (
              '–'
            ) : (
              <>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  {num(best.points)}
                  {practice === 'sing' && <StarIcon filled className="text-lg text-secondary" />}
                </span>
                <span className="sr-only">{pointsLabel(best.points)}</span>
              </>
            )
          }
          extra={
            bestDate && (
              <span className={`truncate text-xs ${isToday ? 'font-semibold text-secondary-text' : 'text-muted'}`}>
                {bestDate}
              </span>
            )
          }
          highlight={isToday}
        />
      </div>

      {view.count === 0 ? (
        <section className="rounded-2xl border border-line bg-surface">
          <Empty />
        </section>
      ) : (
        <>
          <GrowthChart series={view.series} label={pointsLabel} />
          {modes.map((mode) => (
            <Card key={mode} title={modes.length > 1 || mode === 'minor' ? t('stats.byDegreeMode', { mode: t(`functional.mode.${mode}`) }) : t('stats.byDegree')}>
              <ul className="space-y-2.5">
                {CHROMATIC_DEGREES.filter((d) => MODE_DEGREES[mode].includes(d) || byMode[mode][d]).map((degree) => {
                  const score = byMode[mode][degree];
                  const name = degreeName(degree);
                  return (
                    <li key={degree} className="grid grid-cols-[4.5rem_1fr_2.75rem] items-center gap-3 text-sm" aria-label={score ? score.value(name) : name}>
                      <span aria-hidden="true" className="truncate font-medium">
                        {degreeSymbol(degree)}
                      </span>
                      <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                        {score && (
                          <span
                            className="block h-full rounded-full bg-accent-strong"
                            style={{ width: `${Math.max(score.pct, 2)}%` }}
                          />
                        )}
                      </span>
                      <span aria-hidden="true" className="text-right font-semibold tabular-nums">
                        {score ? formatPercent(language, score.pct) : '–'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </>
      )}
    </>
  );
}

type T = ReturnType<typeof useI18n>['t'];
/** A count in the user's language. */
type Num = (n: number) => string;

/** Listen: the answers of `history`; the score is the share of right answers. */
function chooseView({ history }: FunctionalStatsProps['data'], today: Date, t: T, num: Num): PracticeView {
  const all = totals(history);
  return {
    count: all.total,
    score: all.total === 0 ? null : percent(all.right, all.total),
    best: bestDay(history),
    todayPoints: dayPoints(history, today),
    series: dailySeries(history, today),
    byDegree: (mode) => {
      const out: Partial<Record<DegreeId, DegreeScore>> = {};
      for (const [degree, { right, total }] of Object.entries(perDegree(history, mode)) as [DegreeId, { right: number; total: number }][]) {
        out[degree] = { pct: percent(right, total), value: (name) => t('stats.degreeValue', { degree: name, correct: num(right), n: num(total) }) };
      }
      return out;
    },
  };
}

/** Sing: the sung rounds; the score is the stars out of `MAX_POINTS` per round. */
function singView({ sung = emptySung() }: FunctionalStatsProps['data'], today: Date, t: T, num: Num): PracticeView {
  const { history } = sung;
  const all = sungTotals(history);
  return {
    count: all.rounds,
    score: all.rounds === 0 ? null : percent(all.points, all.rounds * MAX_POINTS),
    best: sungBestDay(history),
    todayPoints: sungDayPoints(history, today),
    series: sungDailySeries(history, today),
    byDegree: (mode) => {
      const out: Partial<Record<DegreeId, DegreeScore>> = {};
      for (const [degree, { rounds, points }] of Object.entries(sungPerDegree(history, mode)) as [DegreeId, { rounds: number; points: number }][]) {
        const max = rounds * MAX_POINTS;
        out[degree] = { pct: percent(points, max), value: (name) => t('stats.degreeValue.sing', { degree: name, points: num(points), max: num(max) }) };
      }
      return out;
    },
  };
}
