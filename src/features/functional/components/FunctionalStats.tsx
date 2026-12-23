import { useI18n } from '../../../core/i18n';
import { formatDecimal, formatPercent } from '../../../core/i18n/format';
import { dayKey, keyToDate } from '../../../shared/logic/days';
import { MAX_POINTS } from '../../../core/singing/logic/points';
import type { Practice } from '../../../core/settings/logic/settings';
import { Card, Empty, GrowthChart, Tile } from '../../../core/ui/components/statsParts';
import { StarIcon } from '../../../core/ui/components/icons';
import type { FunctionalData } from '../logic/data';
import { CHROMATIC_DEGREES, MODE_DEGREES, MODES, type DegreeId, type Mode } from '../logic/degrees';
import { chordRoots, romanNumeral } from '../logic/chords';
import { useChordName, useDegreeName, useDegreeSymbol } from './useDegreeName';
import { bestDayOf, dailySeriesOf, dayResults, melodyNoteTotals, perChord, perDegree, type BestDay, type DayPoint, type DegreeTallies, type Tally } from '../logic/stats';
import { emptySung, sungBestDay, sungDailySeries, sungPerDegree, sungTotals } from '../logic/sung';

/** One degree's score: what the bar and the count show, and its accessible value (null: untried). */
interface DegreeScore {
  pct: number;
  /** The sample: "3 of 5", in Sing the stars out of the maximum. */
  count: string;
  value: (name: string) => string;
}

/** What the section shows of one practice, whatever its tallies. */
interface PracticeView {
  /** Questions answered (Listen) or rounds sung (Sing). */
  count: number;
  /** Right answers out of the answers (Listen), stars out of the maximum (Sing); null without any. */
  score: number | null;
  best: BestDay | null;
  series: DayPoint[];
  byDegree: (mode: Mode) => Partial<Record<DegreeId, DegreeScore>>;
  /** Listen only (#143): the chords answered, by root. */
  byChord?: (mode: Mode) => Partial<Record<DegreeId, DegreeScore>>;
  /** Listen only (review #09): the notes of the melodies answered, which the question count tallies once per melody. Null without any. */
  melodyNotes?: Tally | null;
}

const percent = (part: number, whole: number) => (part / whole) * 100;

interface FunctionalStatsProps {
  data: Pick<FunctionalData, 'history' | 'rounds' | 'sung'>;
  /** The practice chosen in the sheet's Listen / Sing switch. */
  practice: Practice;
  /** When the sheet was opened: fixes "today" for the record and the chart. */
  today: Date;
}

/**
 * The Degrees section of the Stats sheet (decision D13), for the practice of the sheet's Listen / Sing switch (story
 * #145; the sung rounds are their own data, `sung.ts`, never merged with the answers): tiles Questions, Accuracy (Sing:
 * Score, the stars out of the maximum) and the most in a day (Sing: stars), and the "By degree" card per mode with results, one
 * row per degree in scale (pitch) order, never sorted by score: the mode's own degrees (the seven of major, the eight of
 * the composite minor) always, plus each chromatic degree of levels 7–8 (`b2 b3 #4 b6 b7` in major) once it has results,
 * so a major-only user never sees five empty rows. An untried degree shows "–" and an empty track. No weakness colours:
 * the bars are `accent-strong` like the interval ones. After the cards comes the shared 30-day
 * `GrowthChart` of the right answers (Sing: stars) per day, worded like the interval charts. Built by `App` and handed
 * to `Stats` as its functional section, so `Stats.tsx` imports no functional logic; the data are never merged with the
 * intervals'.
 *
 * Chords (#143, decision D30): in Listen the tiles and the chart count a chord as one answer, the "By degree" cards leave
 * chords out, and a "By chord" card per mode with chord answers follows them, one row per chord of the mode in pitch
 * order (the Roman numeral, named "Chord 2, minor: 3 of 5").
 */
export default function FunctionalStats({ data, practice, today }: FunctionalStatsProps) {
  const { t, language, locale } = useI18n();
  const degreeName = useDegreeName();
  const symbol = useDegreeSymbol();
  const chordName = useChordName();
  const num = (n: number) => formatDecimal(language, n, 0);
  const view = practice === 'sing' ? singView(data, today, t, num) : chooseView(data, today, t, num);
  const { best } = view;
  const bestDate =
    best === null
      ? null
      : best.key === dayKey(today)
        ? t('stats.today')
        : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(keyToDate(best.key));
  // One "By degree" card per mode with results (major first); the plain title while only major has any.
  const byMode = { major: view.byDegree('major'), minor: view.byDegree('minor') };
  const modes = MODES.filter((mode) => Object.keys(byMode[mode]).length > 0);
  const byChord = { major: view.byChord?.('major') ?? {}, minor: view.byChord?.('minor') ?? {} };
  const chordModes = MODES.filter((mode) => Object.keys(byChord[mode]).length > 0);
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
              <span className="truncate text-xs text-muted">{bestDate}</span>
            )
          }
        />
      </div>

      {view.count === 0 ? (
        <section className="rounded-button border border-line bg-surface">
          <Empty />
        </section>
      ) : (
        <>
          {modes.map((mode) => (
            <Card key={mode} title={modes.length > 1 || mode === 'minor' ? t('stats.byDegreeMode', { mode: t(`functional.mode.${mode}`) }) : t('stats.byDegree')}>
              <ScoreRows
                rows={CHROMATIC_DEGREES.filter((d) => MODE_DEGREES[mode].includes(d) || byMode[mode][d]).map((degree) => ({
                  degree,
                  label: symbol(degree),
                  name: degreeName(degree),
                  score: byMode[mode][degree],
                }))}
              />
            </Card>
          ))}
          {view.melodyNotes && (
            <Card title={t('stats.melodyNotes')}>
              <ScoreRows
                rows={[
                  {
                    degree: '1',
                    label: '♪',
                    name: t('stats.melodyNotes'),
                    score: { pct: percent(view.melodyNotes.right, view.melodyNotes.total), count: t('stats.of', { correct: num(view.melodyNotes.right), n: num(view.melodyNotes.total) }), value: (name) => t('stats.degreeValue', { degree: name, correct: num(view.melodyNotes?.right ?? 0), n: num(view.melodyNotes?.total ?? 0) }) },
                  },
                ]}
              />
            </Card>
          )}
          {chordModes.map((mode) => (
            <Card key={`chord-${mode}`} title={chordModes.length > 1 || mode === 'minor' ? t('stats.byChordMode', { mode: t(`functional.mode.${mode}`) }) : t('stats.byChord')}>
              <ScoreRows
                rows={chordRoots(mode).map((root) => ({ degree: root, label: romanNumeral(mode, root), name: chordName.key(mode, root), score: byChord[mode][root] }))}
              />
            </Card>
          ))}
          <GrowthChart series={view.series} label={pointsLabel} />
        </>
      )}
    </>
  );
}

/** The rows of a "By degree" or "By chord" card: the label, a bar and the count, named with the score ("Degree 4: 9 of 18"). */
function ScoreRows({ rows }: { rows: readonly { degree: DegreeId; label: string; name: string; score: DegreeScore | undefined }[] }) {
  return (
    <ul className="space-y-2.5">
      {rows.map(({ degree, label, name, score }) => (
        <li key={degree} className="grid grid-cols-[4.5rem_1fr_5.5rem] items-center gap-3 text-sm" aria-label={score ? score.value(name) : name}>
          <span aria-hidden="true" className="truncate font-bold">
            {label}
          </span>
          <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-surface-2">
            {score && <span className="block h-full rounded-full bg-accent-strong" style={{ width: `${Math.max(score.pct, 2)}%` }} />}
          </span>
          <span aria-hidden="true" className="text-right font-bold tabular-nums">
            {score?.count ?? '–'}
          </span>
        </li>
      ))}
    </ul>
  );
}

type T = ReturnType<typeof useI18n>['t'];
/** A count in the user's language. */
type Num = (n: number) => string;

/** Listen: the answers of `history`; the score is the share of right answers. */
function chooseView({ history, rounds }: FunctionalStatsProps['data'], today: Date, t: T, num: Num): PracticeView {
  // One result per round (a melody once), like the session counter; days recorded before rounds existed count their answers.
  const days = dayResults(history, rounds);
  const all = Object.values(days).reduce((sum, day) => ({ right: sum.right + day.right, total: sum.total + day.total }), { right: 0, total: 0 });
  const notes = melodyNoteTotals(history);
  return {
    count: all.total,
    score: all.total === 0 ? null : percent(all.right, all.total),
    best: bestDayOf(days, (day) => day?.right ?? 0),
    series: dailySeriesOf(days, today, (day) => ({ attempts: day?.total ?? 0, points: day?.right ?? 0 })),
    melodyNotes: notes.total > 0 ? notes : null,
    byDegree: (mode) => answerScores(perDegree(history, mode), t, num),
    byChord: (mode) => answerScores(perChord(history, mode), t, num),
  };
}

/** The score of each tally: right answers out of the answers. */
function answerScores(tallies: DegreeTallies, t: T, num: Num): Partial<Record<DegreeId, DegreeScore>> {
  const out: Partial<Record<DegreeId, DegreeScore>> = {};
  for (const [degree, { right, total }] of Object.entries(tallies) as [DegreeId, { right: number; total: number }][]) {
    out[degree] = { pct: percent(right, total), count: t('stats.of', { correct: num(right), n: num(total) }), value: (name) => t('stats.degreeValue', { degree: name, correct: num(right), n: num(total) }) };
  }
  return out;
}

/** Sing: the sung rounds; the score is the stars out of `MAX_POINTS` per round. */
function singView({ sung = emptySung() }: FunctionalStatsProps['data'], today: Date, t: T, num: Num): PracticeView {
  const { history } = sung;
  const all = sungTotals(history);
  return {
    count: all.rounds,
    score: all.rounds === 0 ? null : percent(all.points, all.rounds * MAX_POINTS),
    best: sungBestDay(history),
    series: sungDailySeries(history, today),
    byDegree: (mode) => {
      const out: Partial<Record<DegreeId, DegreeScore>> = {};
      for (const [degree, { rounds, points }] of Object.entries(sungPerDegree(history, mode)) as [DegreeId, { rounds: number; points: number }][]) {
        const max = rounds * MAX_POINTS;
        out[degree] = { pct: percent(points, max), count: `${t('stats.of', { correct: num(points), n: num(max) })} ★`, value: (name) => t('stats.degreeValue.sing', { degree: name, points: num(points), max: num(max) }) };
      }
      return out;
    },
  };
}
