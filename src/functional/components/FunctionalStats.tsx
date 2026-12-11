import { useI18n } from '../../i18n';
import { formatDecimal, formatPercent } from '../../i18n/format';
import { dayKey, keyToDate } from '../../logic/days';
import { Card, Empty, GrowthChart, Tile } from '../../components/statsParts';
import { CHROMATIC_DEGREES, degreeSymbol, MODE_DEGREES, MODES } from '../logic/degrees';
import { useDegreeName } from './useDegreeName';
import { bestDay, dailySeries, dayPoints, perDegree, totals, type FunctionalHistory } from '../logic/stats';

interface FunctionalStatsProps {
  history: FunctionalHistory;
  /** When the sheet was opened: fixes "today" for the best-day highlight. */
  today: Date;
}

/**
 * The Degrees section of the Stats sheet (decision D13): tiles Questions, Accuracy and Best day, and the
 * "By degree" card per mode with answers, one row per degree in scale (pitch) order, never sorted by score: the
 * mode's own degrees (the seven of major, the eight of the composite minor) always, plus each chromatic degree of
 * levels 7–8 (`b2 b3 #4 b6 b7` in major) once it has answers, so a major-only user never sees five empty rows. An
 * untried degree shows "–" and an empty track. No weakness colours: the bars are `accent-strong`
 * like the interval ones. Between the tiles and the card sits the shared 30-day `GrowthChart` of the right
 * answers per day (`dailySeries`), worded like the listening chart ("n correct"). Built by `App` and handed to `Stats` as its
 * functional section, so `Stats.tsx` imports no functional logic; the data are never merged with the intervals'.
 */
export default function FunctionalStats({ history, today }: FunctionalStatsProps) {
  const { t, language, locale } = useI18n();
  const degreeName = useDegreeName();
  const all = totals(history);
  const best = bestDay(history);
  // Like the intervals: highlighted when today's points equal the record (also a tie with an earlier day).
  const isToday = best !== null && dayPoints(history, today) === best.points;
  const bestDate =
    best === null
      ? null
      : best.key === dayKey(today)
        ? t('stats.today')
        : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(keyToDate(best.key));
  // One "By degree" card per mode with answers (major first); the plain title while only major has any.
  const byMode = { major: perDegree(history, 'major'), minor: perDegree(history, 'minor') };
  const modes = MODES.filter((mode) => Object.keys(byMode[mode]).length > 0);

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Tile label={t('stats.answers')} value={formatDecimal(language, all.total, 0)} />
        <Tile
          label={t('stats.accuracy')}
          value={all.total === 0 ? '–' : formatPercent(language, (all.right / all.total) * 100)}
        />
        <Tile
          label={t('stats.bestDay')}
          value={
            best === null ? (
              '–'
            ) : (
              <>
                <span aria-hidden="true">{formatDecimal(language, best.points, 0)}</span>
                <span className="sr-only">{t.plural('stats.correct.choose', best.points)}</span>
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

      {all.total === 0 ? (
        <section className="rounded-2xl border border-line bg-surface">
          <Empty />
        </section>
      ) : (
        <>
          <GrowthChart series={dailySeries(history, today)} label={(n) => t.plural('stats.correct.choose', n)} />
          {modes.map((mode) => (
            <Card key={mode} title={modes.length > 1 || mode === 'minor' ? t('stats.byDegreeMode', { mode: t(`functional.mode.${mode}`) }) : t('stats.byDegree')}>
              <ul className="space-y-2.5">
                {CHROMATIC_DEGREES.filter((d) => MODE_DEGREES[mode].includes(d) || byMode[mode][d]).map((degree) => {
                  const tally = byMode[mode][degree];
                  const pct = tally ? (tally.right / tally.total) * 100 : null;
                  const name = degreeName(degree);
                  return (
                    <li
                      key={degree}
                      className="grid grid-cols-[4.5rem_1fr_2.75rem] items-center gap-3 text-sm"
                      aria-label={
                        tally ? t('stats.degreeValue', {
                              degree: name,
                              correct: formatDecimal(language, tally.right, 0),
                              n: formatDecimal(language, tally.total, 0),
                            }) : name
                      }
                    >
                      <span aria-hidden="true" className="truncate font-medium">
                        {degreeSymbol(degree)}
                      </span>
                      <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                        {pct !== null && (
                          <span
                            className="block h-full rounded-full bg-accent-strong"
                            style={{ width: `${Math.max(pct, 2)}%` }}
                          />
                        )}
                      </span>
                      <span aria-hidden="true" className="text-right font-semibold tabular-nums">
                        {pct === null ? '–' : formatPercent(language, pct)}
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
