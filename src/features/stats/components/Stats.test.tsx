import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../../core/intervals/logic/stats';
import { I18nProvider } from '../../../core/i18n';
import { formatDecimal, formatPercent } from '../../../core/i18n/format';
import { MAX_POINTS } from '../../../core/singing/logic/points';
import Stats from './Stats';
import { emptyHistory, TREND_MIN, TREND_THRESHOLD, TREND_WINDOW, CONFUSED_MIN } from '../../../core/intervals/logic/stats';
import { saveAdaptive, saveStats, loadAdaptive, loadSettings, loadStats } from '../../../core/storage/storage';
import { dialog, headerButton, renderApp, selectDegrees } from '../../../test/app';
import { degreeName, en, t } from '../../../test/i18n';
import { degreeSymbol, loadFunctional, rightAnswer, wrongAnswer } from '../../../test/functional';
import { seedAdaptive, seedFunctional, seedSettings, seedStats, TEST_NOW } from '../../../test/seed';

const choose = (intervalId: Attempt['intervalId'], correct: boolean): Attempt => ({
  practice: 'choose',
  intervalId,
  correct,
  date: TEST_NOW,
});

const sing = (intervalId: Attempt['intervalId'], points: 0 | 1 | 2 | 3): Attempt => ({
  practice: 'sing',
  intervalId,
  points,
  date: TEST_NOW,
});

/** Major third: 4 of 5 right; perfect fifth: 1 of 2. */
const ATTEMPTS: Attempt[] = [
  ...[true, true, true, true, false].map((c) => choose('M3', c)),
  choose('P5', true),
  choose('P5', false),
];

function seed() {
  const settings = seedSettings({ practice: 'choose', palette: 'lime' });
  seedStats(ATTEMPTS);
  seedAdaptive('choose', [{ intervalId: 'M3', direction: 'ascending' }]);
  return settings;
}

/** The day labels of the statistics sheet. */
const shortDate = (date: Date) => new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(date);

async function openStats() {
  const view = renderApp();
  await view.user.click(headerButton(en['stats.open']));
  return { ...view, sheet: within(dialog(en['stats.title'])) };
}

describe('statistics', () => {
  it('shows repeated mix-ups with short visual and full spoken names', async () => {
    seedSettings({ practice: 'choose' });
    const miss: Attempt = { practice: 'choose', intervalId: 'M3', correct: false, chosen: 'M6', date: TEST_NOW };
    seedStats([...Array(CONFUSED_MIN).fill(miss), { ...miss, intervalId: 'P5' }]);
    const { sheet } = await openStats();
    const detail = sheet.getByText(t('stats.confused', { name: t('interval.M6.short') }));
    expect(detail).toHaveClass('text-muted', 'text-xs');
    expect(detail.closest('li')?.getAttribute('aria-label')).toContain(t('stats.confused', { name: t('interval.M6.name') }) + '.');
  });

  it.each([-14, 20, TREND_THRESHOLD - 1])('shows only significant singing trends (%i cents)', async cents => {
    seedSettings({ practice: 'sing' });
    const history = seedStats([sing('M3', 2), sing('P5', 3)]);
    saveStats({ ...history, drift: { M3: Array(TREND_MIN).fill(cents), P5: Array(TREND_MIN - 1).fill(cents) } });
    const { sheet } = await openStats();
    const trend = t(cents < 0 ? 'stats.trend.flat' : 'stats.trend.sharp');
    const value = t('sing.cents', { value: (cents < 0 ? '−' : '+') + Math.abs(cents) });
    const detail = sheet.queryByText(`${trend} · ${value}`);
    if (Math.abs(cents) < TREND_THRESHOLD) expect(detail).toBeNull();
    else {
      expect(detail).toHaveClass('text-muted');
      expect(detail?.closest('li')?.getAttribute('aria-label')).toContain(`${trend}, ${value}.`);
    }
  });

  it('shows the totals and the per-interval scores of the seeded history', async () => {
    seed();
    const { sheet } = await openStats();
    expect(within(sheet.getByText(en['stats.answers']).parentElement as HTMLElement).getByText('7')).toBeInTheDocument();
    expect(within(sheet.getByText(en['stats.accuracy']).parentElement as HTMLElement).getByText('71%')).toBeInTheDocument();
    expect(
      sheet.getByRole('listitem', { name: t('stats.intervalValue', { name: t('interval.M3.name'), correct: 4, n: 5 }) }),
    ).toHaveTextContent(t('stats.of', { correct: '4', n: '5' }));
    expect(
      sheet.getByRole('listitem', { name: t('stats.intervalValue', { name: t('interval.P5.name'), correct: 1, n: 2 }) }),
    ).toHaveTextContent(t('stats.of', { correct: '1', n: '2' }));
  });

  it('compares the latest answers with the ones before them at the same level only', async () => {
    seedSettings({ practice: 'choose' });
    const at = (level: 1 | 2, correct: boolean): Attempt => ({ ...choose('M3', correct), direction: 'ascending', level });
    const group = (correct: boolean) => Array.from({ length: TREND_WINDOW }, () => at(1, correct));
    seedStats([...group(false), ...group(true)]);
    const first = await openStats();
    const card = first.sheet.getByRole('heading', { name: t('stats.sameLevel', { level: t('level.n', { n: 1 }) }) }).parentElement as HTMLElement;
    expect(within(card).getByText(t('stats.before', { n: TREND_WINDOW })).parentElement).toHaveTextContent(formatPercent('en', 0));
    expect(within(card).getByText(t('stats.latest', { n: TREND_WINDOW })).parentElement).toHaveTextContent(formatPercent('en', 100));
    first.unmount();

    seedStats([...group(false), ...group(true), at(2, false)]);
    const second = await openStats();
    expect(second.sheet.queryByText(t('stats.latest', { n: TREND_WINDOW }))).not.toBeInTheDocument();
  });

  it.each([true, false])('says where the data lives (with data: %s)', async (withData) => {
    if (withData) seed();
    else seedSettings();
    const { sheet } = await openStats();
    expect(sheet.getByText(en['stats.local'])).toBeInTheDocument();
  });

  it('puts the pair mixed up most, with its review, before the list of intervals', async () => {
    seedSettings({ practice: 'choose' });
    const miss: Attempt = { practice: 'choose', intervalId: 'M3', correct: false, chosen: 'M6', direction: 'ascending', date: TEST_NOW };
    seedStats(Array<Attempt>(CONFUSED_MIN).fill(miss));
    const { sheet } = await openStats();
    const titles = sheet.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(titles).toEqual([en['stats.mixedUp'], en['stats.byInterval']]);
    const card = within(sheet.getByRole('heading', { name: en['stats.mixedUp'] }).parentElement as HTMLElement);
    expect(card.getByRole('button', { name: t('set.review', { a: t('interval.M3.short'), b: t('interval.M6.short') }) })).toBeInTheDocument();
  });

  it('reset asks for confirmation: cancel keeps the data', async () => {
    seed();
    const { user, sheet } = await openStats();
    await user.click(sheet.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetCancel'] }));
    expect(screen.queryByRole('dialog', { name: en['stats.resetConfirm'] })).not.toBeInTheDocument();
    expect(Object.keys(loadStats().days)).toHaveLength(1);
    expect(Object.keys(loadAdaptive().items)).toHaveLength(1);
    expect(sheet.getByText('7')).toBeInTheDocument();
  });

  it('confirming clears statistics and adaptive scores but not the settings', async () => {
    const settings = seed();
    const history = seedStats([{ practice: 'choose', intervalId: 'M3', chosen: 'P5', correct: false, direction: 'ascending', date: TEST_NOW }]);
    saveStats({ ...history, drift: { M3: [-14] } });
    saveAdaptive({ ...loadAdaptive(), confusion: { 'choose:ascending:M3:P5': 0.3 } });
    const { user, sheet } = await openStats();
    await user.click(sheet.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));

    expect(loadStats()).toEqual(emptyHistory());
    expect(loadAdaptive().items).toEqual({});
    expect(loadAdaptive().confusion).toBeUndefined();
    expect(loadSettings()).toEqual(settings);
    expect(sheet.getAllByText(en['stats.empty']).length).toBeGreaterThan(0);
    expect(sheet.queryByRole('button', { name: en['stats.reset'] })).not.toBeInTheDocument();
  });

  it('switches to the singing statistics, scored in stars', async () => {
    seedSettings({ practice: 'choose' });
    seedStats([
      ...ATTEMPTS,
      sing('M2', 3),
      sing('M2', 1),
      sing('P5', 0),
    ]);
    const { user, sheet } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['practice.sing'] }));
    expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
    expect(within(sheet.getByText(en['stats.answers']).parentElement as HTMLElement).getByText('3')).toBeInTheDocument();
    // 4 stars of 9.
    expect(within(sheet.getByText(en['stats.score']).parentElement as HTMLElement).getByText('44%')).toBeInTheDocument();
    expect(
      sheet.getByRole('listitem', { name: t('stats.intervalValue.sing', { name: t('interval.M2.name'), points: 4, max: 6 }) }),
    ).toBeInTheDocument();
    expect(sheet.queryByRole('listitem', { name: new RegExp(t('interval.M3.name')) })).not.toBeInTheDocument();
  });

  it('opens on the practice of the settings, with nothing to show for an unused one', async () => {
    seedSettings({ practice: 'sing' });
    seedStats(ATTEMPTS);
    const { sheet } = await openStats();
    expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
    expect(sheet.getByText(en['stats.empty'])).toBeInTheDocument();
    expect(sheet.queryByRole('table')).not.toBeInTheDocument();
  });

  it('the best day shows its points and date, and "Today" once today matches it', async () => {
    seedSettings({ practice: 'choose' });
    const earlier = new Date(TEST_NOW.getFullYear(), TEST_NOW.getMonth(), TEST_NOW.getDate() - 3, 12);
    const onEarlier = (correct: boolean): Attempt => ({ ...choose('M3', correct), date: earlier });
    seedStats([onEarlier(true), onEarlier(true), onEarlier(true), onEarlier(false), choose('P5', true)]);
    const { sheet, unmount } = await openStats();
    const bestTile = () => sheet.getByText(en['stats.bestDay']).parentElement as HTMLElement;
    const earlierLabel = shortDate(earlier);
    expect(within(bestTile()).getByText(t.plural('stats.correct.choose', 3))).toBeInTheDocument();
    expect(within(bestTile()).getByText(earlierLabel)).toBeInTheDocument();

    // The chart table is cumulative: 3 right that day, 4 by today.
    const table = within(sheet.getByRole('table', { name: en['stats.month'] }));
    expect(table.getByRole('row', { name: `${earlierLabel} ${t.plural('stats.correct.choose', 3)}` })).toBeInTheDocument();
    const todayLabel = shortDate(TEST_NOW);
    expect(table.getByRole('row', { name: `${todayLabel} ${t.plural('stats.correct.choose', 4)}` })).toBeInTheDocument();
    unmount();

    seedStats([onEarlier(true), onEarlier(true), onEarlier(true), ...[1, 2, 3, 4].map(() => choose('P5', true))]);
    const again = await openStats();
    const tile = again.sheet.getByText(en['stats.bestDay']).parentElement as HTMLElement;
    expect(within(tile).getByText(t.plural('stats.correct.choose', 4))).toBeInTheDocument();
    expect(within(tile).getByText(en['stats.today'])).toBeInTheDocument();
  });
});

const degreeRow = (n: string, correct: number, total: number) =>
  t('stats.degreeValue', { degree: t('functional.degree', { degree: n }), correct, n: total });

describe('statistics: Degrees section', () => {
  it('In key comes first, and the sheet opens on the domain of the home from any page', async () => {
    seedSettings({ trainingDomain: 'degrees' });
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: en['pager.tuner'] }));
    await user.click(headerButton(en['stats.open']));
    const switcher = within(within(dialog(en['stats.title'])).getByRole('radiogroup', { name: en['stats.section'] }));
    expect(switcher.getAllByRole('radio')[0]).toBe(switcher.getByRole('radio', { name: en['stats.section.degrees'] }));
    expect(switcher.getByRole('radio', { name: en['stats.section.degrees'] })).toBeChecked();
  });

  it('the switch opens on Intervals when the home is on them; the Listen/Sing switch sits under it in both domains, one choice for both', async () => {
    seedSettings({ practice: 'choose' });
    const { sheet, user } = await openStats();
    expect(sheet.getByRole('radio', { name: en['stats.section.intervals'] })).toBeChecked();
    expect(sheet.getByRole('radio', { name: en['practice.choose'] })).toBeChecked();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    expect(sheet.getByRole('radiogroup', { name: en['start.practice'] })).toBeInTheDocument();
    await user.click(sheet.getByRole('radio', { name: en['practice.sing'] }));
    expect(within(sheet.getByText(en['stats.score']).parentElement as HTMLElement).getByText('–')).toBeInTheDocument();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.intervals'] }));
    expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
  });

  it('empty: tiles 0 / – / – and the empty card', async () => {
    seedSettings({ practice: 'choose' });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const tile = (label: string) => sheet.getByText(label).parentElement as HTMLElement;
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 0, 0))).toBeInTheDocument();
    expect(within(tile(en['stats.accuracy'])).getByText('–')).toBeInTheDocument();
    expect(within(tile(en['stats.bestDay'])).getByText('–')).toBeInTheDocument();
    expect(sheet.getByText(en['stats.empty'])).toBeInTheDocument();
    expect(sheet.queryByText(en['stats.byDegree'])).not.toBeInTheDocument();
  });

  it('filled: rows in scale order, untried degrees as dashes, never merged with the intervals', async () => {
    seedSettings({ practice: 'choose' });
    seedStats(ATTEMPTS);
    seedFunctional({
      answers: [
        ...Array.from({ length: 9 }, () => rightAnswer('4')),
        ...Array.from({ length: 9 }, () => wrongAnswer('4', '5')),
        rightAnswer('1'),
      ],
    });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const tile = (label: string) => sheet.getByText(label).parentElement as HTMLElement;
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 19, 0))).toBeInTheDocument();
    expect(within(tile(en['stats.accuracy'])).getByText(formatPercent('en', (10 / 19) * 100))).toBeInTheDocument();
    const card = within(sheet.getByText(en['stats.byDegree']).parentElement as HTMLElement);
    const rows = card.getAllByRole('listitem');
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      degreeRow('1', 1, 1),
      t('functional.degree', { degree: '2' }),
      t('functional.degree', { degree: '3' }),
      degreeRow('4', 9, 18),
      t('functional.degree', { degree: '5' }),
      t('functional.degree', { degree: '6' }),
      t('functional.degree', { degree: '7' }),
    ]);
    expect(rows[3]).toHaveTextContent(t('stats.of', { correct: '9', n: '18' }));
    expect(rows[1]).toHaveTextContent('–');
    expect(sheet.queryByText(en['stats.byInterval'])).not.toBeInTheDocument();
  });

  it('shows minor apart from major: one card per mode, minor degrees flat in the names, phase 1 data as major', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({
      answers: [
        rightAnswer('3'),
        rightAnswer('3'),
        { ...rightAnswer('b3'), mode: 'minor' },
        { ...wrongAnswer('b3', '2'), mode: 'minor' },
        { ...rightAnswer('b7'), mode: 'minor' },
      ],
    });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const card = (mode: 'major' | 'minor') =>
      within(sheet.getByText(t('stats.byDegreeMode', { mode: en[`functional.mode.${mode}`] })).parentElement as HTMLElement);
    const row = (n: string, correct: number, total: number) =>
      t('stats.degreeValue', { degree: degreeName(n), correct, n: total });
    expect(card('major').getAllByRole('listitem').map((r) => r.getAttribute('aria-label'))).toEqual([
      degreeName('1'),
      degreeName('2'),
      row('3', 2, 2),
      degreeName('4'),
      degreeName('5'),
      degreeName('6'),
      degreeName('7'),
    ]);
    const minor = card('minor').getAllByRole('listitem');
    expect(minor.map((r) => r.getAttribute('aria-label'))).toEqual([
      degreeName('1'),
      degreeName('2'),
      row('b3', 1, 2),
      degreeName('4'),
      degreeName('5'),
      degreeName('b6'),
      row('b7', 1, 1),
      degreeName('7'),
    ]);
    expect(minor[2]).toHaveTextContent(degreeSymbol('b3'));
    // The tiles total both modes.
    const tile = (label: string) => sheet.getByText(label).parentElement as HTMLElement;
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 5, 0))).toBeInTheDocument();
  });

  it('adds a chromatic degree with answers to the major card, in pitch order, with its accidental; never the untried ones', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({ level: 7, answers: [rightAnswer('#4'), wrongAnswer('#4', '4'), rightAnswer('b7'), rightAnswer('5')] });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const row = (n: string, correct: number, total: number) => t('stats.degreeValue', { degree: degreeName(n), correct, n: total });
    const rows = within(sheet.getByText(en['stats.byDegree']).parentElement as HTMLElement).getAllByRole('listitem');
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      degreeName('1'),
      degreeName('2'),
      degreeName('3'),
      degreeName('4'),
      row('#4', 1, 2),
      row('5', 1, 1),
      degreeName('6'),
      row('b7', 1, 1),
      degreeName('7'),
    ]);
    expect(rows[4]).toHaveTextContent(degreeSymbol('#4'));
    expect(rows[4]?.getAttribute('aria-label')).not.toMatch(/[♭♯]/);
  });

  it('keeps the plain "By degree" title while only major has answers', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({ answers: [rightAnswer('3')] });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    expect(sheet.getByText(en['stats.byDegree'])).toBeInTheDocument();
    expect(sheet.queryByText(new RegExp(en['functional.mode.minor']))).not.toBeInTheDocument();
  });

  it('the 30-day chart and its table show the functional right answers, cumulative, apart from the intervals', async () => {
    seedSettings({ practice: 'choose' });
    const earlier = new Date(TEST_NOW.getFullYear(), TEST_NOW.getMonth(), TEST_NOW.getDate() - 3, 12);
    seedStats([{ ...choose('M3', true), date: earlier }, ...ATTEMPTS]);
    seedFunctional({
      answers: [rightAnswer('1', earlier), rightAnswer('3', earlier), wrongAnswer('4', '5', earlier), rightAnswer('5')],
    });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const table = within(sheet.getByRole('table', { name: en['stats.month'] }));
    expect(table.getAllByRole('row')).toHaveLength(3);
    expect(table.getByRole('row', { name: `${shortDate(earlier)} ${t.plural('stats.correct.choose', 2)}` })).toBeInTheDocument();
    expect(table.getByRole('row', { name: `${shortDate(TEST_NOW)} ${t.plural('stats.correct.choose', 3)}` })).toBeInTheDocument();

    // The Intervals section keeps its own chart (8 attempts, 6 right by today), not the degrees' one.
    await user.click(sheet.getByRole('radio', { name: en['stats.section.intervals'] }));
    const intervals = within(sheet.getByRole('table', { name: en['stats.month'] }));
    expect(intervals.getAllByRole('row')).toHaveLength(3);
    expect(intervals.getByRole('row', { name: `${shortDate(TEST_NOW)} ${t.plural('stats.correct.choose', 6)}` })).toBeInTheDocument();
  });

  it('the reset button shows with only functional data', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({ answers: [rightAnswer('3')] });
    const { sheet } = await openStats();
    expect(sheet.getByRole('button', { name: en['stats.reset'] })).toBeInTheDocument();
  });

  it('opens on the domain given by initialDomain, on that domain\'s practice', () => {
    render(
      <I18nProvider preference="en">
        <Stats
          openedAt={TEST_NOW}
          history={emptyHistory()}
          practice="choose"
          initialDomain="degrees"
          functional={{ hasData: false, practice: 'sing', content: (practice) => <p>degrees section: {practice}</p> }}
          onPractisePair={() => {}}
          onReset={() => {}}
          onClose={() => {}}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('radio', { name: en['stats.section.degrees'] })).toBeChecked();
    expect(screen.getByText('degrees section: sing')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
  });

  it('the most in a day is a volume: it names its day and stays neutral, even when it is today', async () => {
    seedSettings({ practice: 'choose' });
    const yesterday = new Date(TEST_NOW.getFullYear(), TEST_NOW.getMonth(), TEST_NOW.getDate() - 1, 12);
    seedFunctional({ answers: [rightAnswer('1', yesterday), rightAnswer('3', yesterday), rightAnswer('5')] });
    const first = await openStats();
    await first.user.click(first.sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const tile = () => first.sheet.getByText(en['stats.bestDay']).parentElement as HTMLElement;
    expect(within(tile()).getByText(shortDate(yesterday))).toBeInTheDocument();
    expect(within(tile()).getByText(shortDate(yesterday))).not.toHaveClass('font-semibold');
    first.unmount();

    seedFunctional({ answers: [rightAnswer('1', yesterday), rightAnswer('3'), rightAnswer('5')] });
    const again = await openStats();
    await again.user.click(again.sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    const best = again.sheet.getByText(en['stats.bestDay']).parentElement as HTMLElement;
    expect(within(best).getByText(en['stats.today'])).toHaveClass('text-muted');
  });

  it('Sing: rounds, score in stars, best day in stars and the stars per degree, apart from the answers', async () => {
    seedSettings({ practice: 'choose' });
    const yesterday = new Date(TEST_NOW.getFullYear(), TEST_NOW.getMonth(), TEST_NOW.getDate() - 1, 12);
    seedFunctional({
      answers: [rightAnswer('3'), wrongAnswer('5', '4')],
      sung: [
        { degree: '5', points: 3, date: yesterday },
        { degree: '5', points: 0, date: yesterday },
        { degree: '3', points: 2 },
        { degree: 'b3', mode: 'minor', points: 1 },
      ],
    });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    await user.click(sheet.getByRole('radio', { name: en['practice.sing'] }));
    const tile = (label: string) => sheet.getByText(label).parentElement as HTMLElement;
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 4, 0))).toBeInTheDocument();
    expect(within(tile(en['stats.score'])).getByText(formatPercent('en', (6 / (4 * MAX_POINTS)) * 100))).toBeInTheDocument();
    expect(within(tile(en['stats.bestDay'])).getByText(t.plural('stats.correct.sing', 3))).toBeInTheDocument();
    expect(within(tile(en['stats.bestDay'])).getByText(shortDate(yesterday))).toBeInTheDocument();
    const card = (mode: 'major' | 'minor') =>
      within(sheet.getByText(t('stats.byDegreeMode', { mode: en[`functional.mode.${mode}`] })).parentElement as HTMLElement);
    const row = (n: string, points: number, rounds: number) => t('stats.degreeValue.sing', { degree: degreeName(n), points, max: rounds * MAX_POINTS });
    const major = card('major').getAllByRole('listitem');
    expect(major.map((r) => r.getAttribute('aria-label'))).toEqual([
      degreeName('1'),
      degreeName('2'),
      row('3', 2, 1),
      degreeName('4'),
      row('5', 3, 2),
      degreeName('6'),
      degreeName('7'),
    ]);
    expect(major[4]).toHaveTextContent(t('stats.of', { correct: '3', n: '6' }));
    expect(card('minor').getByRole('listitem', { name: row('b3', 1, 1) })).toBeInTheDocument();
    const table = within(sheet.getByRole('table', { name: en['stats.month'] }));
    expect(table.getByRole('row', { name: `${shortDate(TEST_NOW)} ${t.plural('stats.correct.sing', 6)}` })).toBeInTheDocument();

    // Listen keeps its own answers.
    await user.click(sheet.getByRole('radio', { name: en['practice.choose'] }));
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 2, 0))).toBeInTheDocument();
  });

  it('Sing without sung rounds: tiles 0 / – / – and the empty card, also with answers in Listen', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({ answers: [rightAnswer('3')] });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    await user.click(sheet.getByRole('radio', { name: en['practice.sing'] }));
    const tile = (label: string) => sheet.getByText(label).parentElement as HTMLElement;
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 0, 0))).toBeInTheDocument();
    expect(within(tile(en['stats.score'])).getByText('–')).toBeInTheDocument();
    expect(within(tile(en['stats.bestDay'])).getByText('–')).toBeInTheDocument();
    expect(sheet.getByText(en['stats.empty'])).toBeInTheDocument();
  });

  it('opened from the Degrees page in Sing, it shows the Degrees Sing view; the sung rounds alone keep the reset button', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({ practice: 'sing', sung: [{ degree: '1', points: 3 }] });
    const { user } = renderApp();
    selectDegrees();
    await user.click(headerButton(en['stats.open']));
    const sheet = within(dialog(en['stats.title']));
    expect(sheet.getByRole('radio', { name: en['stats.section.degrees'] })).toBeChecked();
    expect(sheet.getByRole('radio', { name: en['practice.sing'] })).toBeChecked();
    expect(within(sheet.getByText(en['stats.score']).parentElement as HTMLElement).getByText(formatPercent('en', 100))).toBeInTheDocument();
    await user.click(sheet.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    expect(loadFunctional().sung).toBeUndefined();
    expect(loadFunctional().practice).toBe('sing');
    expect(sheet.queryByRole('button', { name: en['stats.reset'] })).not.toBeInTheDocument();
  });

  it('reset clears the functional data too, even with only those, and keeps the level', async () => {
    seedSettings({ practice: 'choose' });
    seedFunctional({ level: 2, answers: [rightAnswer('3'), wrongAnswer('4', '5')] });
    const { sheet, user } = await openStats();
    await user.click(sheet.getByRole('radio', { name: en['stats.section.degrees'] }));
    await user.click(sheet.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    const tile = (label: string) => sheet.getByText(label).parentElement as HTMLElement;
    expect(within(tile(en['stats.answers'])).getByText(formatDecimal('en', 0, 0))).toBeInTheDocument();
    expect(within(tile(en['stats.accuracy'])).getByText('–')).toBeInTheDocument();
    expect(sheet.getByText(en['stats.empty'])).toBeInTheDocument();
    expect(sheet.queryByRole('button', { name: en['stats.reset'] })).not.toBeInTheDocument();
    expect(loadFunctional().level).toBe(2);
  });
});

it('filters only the interval rows by direction and resets the filter when closed', async () => {
  seedSettings();
  seedStats([
    { ...choose('M3', true), direction: 'ascending' },
    { ...choose('M3', false), direction: 'descending' },
    { ...choose('P5', true), direction: 'ascending' },
  ]);
  const { user, sheet } = await openStats();
  const group = within(sheet.getByRole('radiogroup', { name: en['start.direction'] }));
  const name = t('interval.M3.name');
  const row = (correct: number, n: number) => t('stats.intervalValue', { name, correct, n });
  expect(sheet.getByRole('listitem', { name: row(1, 2) })).toBeInTheDocument();
  await user.click(group.getByRole('radio', { name: en['mode.descending'] }));
  expect(sheet.getByRole('listitem', { name: row(0, 1) })).toBeInTheDocument();
  expect(sheet.queryByText(t('interval.P5.short'), { exact: true })).toBeNull();
  // One day of practice is not a trend: no chart yet.
  expect(sheet.queryByRole('heading', { name: en['stats.month'] })).not.toBeInTheDocument();
  await user.click(sheet.getByRole('button', { name: en['stats.close'] }));
  await user.click(headerButton(en['stats.open']));
  const reopened = within(dialog(en['stats.title']));
  expect(reopened.getByRole('radio', { name: en['stats.direction.all'] })).toBeChecked();
  expect(reopened.getByRole('listitem', { name: row(1, 2) })).toBeInTheDocument();
});
