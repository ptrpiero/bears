import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LEVEL_NUMBERS, MAX_LEVEL, MIN_CUSTOM_INTERVALS, resolveIntervals, resolveSingIntervals, SING_LEVELS } from '../../../core/intervals/logic/levels';
import { masteryWindow } from '../../../core/intervals/logic/mastery';
import type { Attempt } from '../../../core/intervals/logic/stats';
import { effectiveTolerance } from '../../../core/singing/logic/singing';
import { MODES, SING_MODES } from '../../../core/intervals/logic/modes';
import { toggleVoice, VOICES } from '../../../core/music/logic/voices';
import { loadSettings } from '../../../core/storage/storage';
import { chipName, dialog, homePage, renderApp, setupList } from '../../../test/app';
import { en, escapeRegExp, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedSettings, seedStats, TEST_NOW } from '../../../test/seed';

const training = () => within(homePage(en['pager.train']));
const intervalsTitle = (n: number) => t('intervals.title', { n });

const openSetup = (user: UserEvent, value: string) => user.click(training().getByRole('button', { name: chipName(value) }));
const customRadio = () => setupList(en['start.level']).getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) });
/** The intervals of the custom level, in the open setup sheet. */
const picker = (n: number) => within(dialog(en['functional.exercise'])).getByRole('group', { name: intervalsTitle(n) });

describe('custom level', () => {
  it('"Custom" adds the direction and the intervals to the setup, never below the minimum, and a numbered level takes them away', async () => {
    seedSettings({ level: 1, customIntervals: ['M3', 'P5', 'P8'] });
    const { user } = renderApp();
    await openSetup(user, t('level.n', { n: 1 }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(customRadio());
    expect(loadSettings().level).toBe('custom');
    expect(setupList(en['start.direction']).getAllByRole('radio')).toHaveLength(MODES.length);

    await user.click(within(picker(3)).getByRole('checkbox', { name: t('interval.P8.name') }));
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5']);
    const third = within(picker(MIN_CUSTOM_INTERVALS)).getByRole('checkbox', { name: t('interval.M3.name') });
    expect(third).toBeEnabled();
    expect(third).toHaveAttribute('aria-disabled', 'true');
    await user.click(third);
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5']);

    await user.click(within(picker(2)).getByRole('checkbox', { name: t('interval.m6.name') }));
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5', 'm6']);

    await user.click(setupList(en['start.level']).getByRole('radio', { name: new RegExp(`^${t('level.n', { n: 2 })}`) }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(loadSettings()).toMatchObject({ level: 2, customIntervals: ['M3', 'P5', 'm6'] });
  });

});

const practiceCard = (key: 'practice.choose' | 'practice.sing') =>
  within(training().getByRole('radiogroup', { name: en['start.practice'] })).getByRole('radio', { name: en[key] });
const voiceChip = (names: string) => training().getByRole('button', { name: new RegExp(`^${en['start.voice']}: ?.*${names}$`) });
const voice = (v: (typeof VOICES)[number]) => within(dialog(en['start.voice'])).getByRole('checkbox', { name: new RegExp(`^${en[`voice.${v}.name`]}`) });

describe('training page', () => {
  it('warns about unsupported microphone capture when Sing is selected', () => {
    mic.unsupported = true;
    seedSettings({ practice: 'sing' });
    renderApp();
    expect(training().getByRole('alert')).toHaveTextContent(en['sing.micUnsupported']);
    expect(mic.starts).toBe(0);
  });

  it('the practice pill switches between listening and singing and persist the choice', async () => {
    seedSettings({ practice: 'choose' });
    const { user } = renderApp();
    expect(practiceCard('practice.choose')).toBeChecked();
    expect(training().queryByRole('button', { name: new RegExp(`^${en['start.voice']}`) })).not.toBeInTheDocument();

    await user.click(practiceCard('practice.sing'));
    expect(practiceCard('practice.sing')).toBeChecked();
    expect(practiceCard('practice.choose')).not.toBeChecked();
    expect(loadSettings().practice).toBe('sing');
    expect(training().getByRole('heading', { name: en['start.title.sing'] })).toBeInTheDocument();
  });

  it('choosing Sing leaves the microphone off', async () => {
    seedSettings({ practice: 'choose' });
    const { user } = renderApp();
    await user.click(practiceCard('practice.sing'));
    expect(mic.starts).toBe(0);
  });

  it('choosing a voice clears the measured range', async () => {
    seedSettings({ practice: 'sing', voices: ['T'], measuredRange: { low: 52, high: 70 } });
    const { user } = renderApp();
    await user.click(voiceChip(en['voice.T.name']));
    await user.click(voice('A'));
    expect(loadSettings().measuredRange).toBeNull();
  });

  it('the voice chip names the voices and opens their sheet, never leaving none', async () => {
    seedSettings({ practice: 'sing', voices: ['S'] });
    const { user } = renderApp();
    await user.click(voiceChip(en['voice.S.name']));
    expect(voice('S')).toBeChecked();
    await user.click(voice('A'));
    expect(loadSettings().voices).toEqual(toggleVoice(['S'], 'A'));

    await user.click(voice('S'));
    expect(loadSettings().voices).toEqual(['A']);
    await user.click(voice('A'));
    expect(loadSettings().voices).toEqual(['A']);
    expect(voice('A')).toBeChecked();
    await user.click(voice('B'));
    await user.click(within(dialog(en['start.voice'])).getByRole('button', { name: en['common.close'] }));
    expect(voiceChip(`${en['voice.A.name']}, ${en['voice.B.name']}`)).toBeInTheDocument();
  });

  it('the chip says the direction, and Custom lets it be chosen, with harmonic only for listening', async () => {
    seedSettings({ practice: 'choose', level: 'custom', mode: 'ascending', singLevel: 2 });
    const { user } = renderApp();
    await openSetup(user, `${en['level.custom']} · ${en['start.direction.ascending']}`);
    await user.click(setupList(en['start.direction']).getByRole('radio', { name: en['mode.harmonic'] }));
    expect(loadSettings().mode).toBe('harmonic');
    await user.click(within(dialog(en['functional.exercise'])).getByRole('button', { name: en['common.close'] }));
    expect(training().getByRole('button', { name: chipName(`${en['level.custom']} · ${en['mode.harmonic']}`) })).toBeInTheDocument();

    // Singing with a numbered level: the level decides the direction.
    await user.click(practiceCard('practice.sing'));
    await openSetup(user, `${t('level.n', { n: 2 })} · ${en['start.direction.ascending']}`);
    expect(within(dialog(en['functional.exercise'])).queryByRole('radiogroup', { name: en['start.direction'] })).not.toBeInTheDocument();
  });

  it('with the custom sing level the setup offers the singing directions', async () => {
    seedSettings({ practice: 'sing', singLevel: 'custom', mode: 'descending' });
    const { user } = renderApp();
    await openSetup(user, `${en['level.custom']} · ${en['start.direction.descending']}`);
    const directions = setupList(en['start.direction']);
    expect(directions.getAllByRole('radio')).toHaveLength(SING_MODES.length);
    expect(directions.queryByRole('radio', { name: en['mode.harmonic'] })).not.toBeInTheDocument();
    await user.click(directions.getByRole('radio', { name: en['mode.mixed'] }));
    expect(loadSettings().mode).toBe('mixed');
  });

  it('says in the "?" bubble what is asked, in place of a caption', async () => {
    seedSettings();
    const { user } = renderApp();
    expect(training().queryByText(en['start.goal.choose'])).not.toBeInTheDocument();
    await user.click(training().getByRole('button', { name: en['help.open'] }));
    expect(training().getByText(en['start.goal.choose'])).toBeInTheDocument();
    await user.click(practiceCard('practice.sing'));
    await user.click(training().getByRole('button', { name: en['help.open'] }));
    expect(training().getByText(en['start.goal.sing'])).toBeInTheDocument();
  });
});

describe('progress to the next level', () => {
  const line = () => training().queryByRole('progressbar', { name: en['start.nextLevel'] });
  const attempt: Attempt = { practice: 'choose', intervalId: 'M3', correct: true, direction: 'ascending', level: 1, date: TEST_NOW };
  const window = masteryWindow('choose', resolveIntervals(1, []).length);

  it('is absent before the first round, on Custom and at the last level', () => {
    seedSettings({ level: 1 });
    const { unmount } = renderApp();
    expect(line()).not.toBeInTheDocument();
    unmount();
    for (const level of ['custom', MAX_LEVEL] as const) {
      seedSettings({ level });
      seedStats([{ ...attempt, level: level === 'custom' ? undefined : level }]);
      const view = renderApp();
      expect(line()).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it('fills with the rounds played and says how many are left', () => {
    seedSettings({ level: 1 });
    seedStats(Array.from({ length: window - 2 }, () => attempt));
    renderApp();
    expect(line()).toHaveAttribute('aria-valuenow', String(Math.floor(((window - 2) / window) * 100)));
    expect(training().getByText(t.plural('start.roundsLeft', 2))).toBeInTheDocument();
  });

  it('with enough rounds but an interval still weak it is not full and counts nothing', () => {
    seedSettings({ level: 1 });
    seedStats(Array.from({ length: window }, () => attempt));
    renderApp();
    expect(Number(line()?.getAttribute('aria-valuenow'))).toBeLessThan(100);
    expect(training().queryByText(new RegExp(t.plural('start.roundsLeft', 2).replace('2', '\\d+')))).not.toBeInTheDocument();
  });
});

describe('numbered interval levels', () => {
  it('offers eight listening levels with spoken hints and keeps the custom direction for later', async () => {
    seedSettings({ practice: 'choose', mode: 'descending' });
    const { user } = renderApp();
    await openSetup(user, t('level.n', { n: 1 }));
    const sheet = setupList(en['start.level']);
    expect(sheet.getAllByRole('radio')).toHaveLength(LEVEL_NUMBERS.length + 1);
    const level = (n: number) => sheet.getByRole('radio', { name: new RegExp(`^${escapeRegExp(t('level.n', { n }))}\\s*,`) });
    expect(level(2)).toHaveAccessibleName(new RegExp(escapeRegExp(en['interval.m3.name'])));
    expect(level(5)).toHaveAccessibleName(new RegExp(escapeRegExp(en['mode.descending'])));
    expect(level(6)).toHaveAccessibleName(new RegExp(escapeRegExp(en['level.hint.updown'])));
    expect(level(7)).toHaveAccessibleName(new RegExp(escapeRegExp(en['mode.harmonic'])));
    const highest = level(MAX_LEVEL);
    expect(highest).toHaveAccessibleName(new RegExp(escapeRegExp(en['interval.P12.name'])));
    expect(highest).toHaveAccessibleName(new RegExp(escapeRegExp(en['level.axis.compound'])));
    await user.click(highest);
    expect(loadSettings()).toMatchObject({ level: MAX_LEVEL, mode: 'descending' });
  });

  it('says what each level adds, in full words to screen readers, and the tuning of the singing ones', async () => {
    seedSettings({ practice: 'sing' });
    const { user } = renderApp();
    await openSetup(user, t('level.n', { n: 1 }));
    const sheet = setupList(en['start.level']);
    const { adds } = SING_LEVELS[3];
    const total = resolveSingIntervals(3, []).length;
    expect(sheet.getByText(t('level.adds', { items: adds.map((id) => t(`interval.${id}.short`)).join(' '), n: total }), { exact: false })).toBeInTheDocument();
    expect(sheet.getByText(t('level.adds', { items: adds.map((id) => t(`interval.${id}.name`)).join(', '), n: total }), { exact: false })).toHaveClass('sr-only');
    expect(sheet.getByRole('radio', { name: new RegExp(escapeRegExp(`${en['level.hint.tuning']} · ${t('settings.toleranceValue', { n: effectiveTolerance('auto', 7) })}`)) })).toBeInTheDocument();
  });

  it('says what the next level still needs at the level in use, once it has answers', async () => {
    seedSettings({ level: 1 });
    seedStats([{ practice: 'choose', intervalId: 'M3', correct: true, direction: 'ascending', level: 1, date: TEST_NOW }]);
    const { user } = renderApp();
    await openSetup(user, t('level.n', { n: 1 }));
    const left = masteryWindow('choose', resolveIntervals(1, []).length) - 1;
    expect(setupList(en['start.level']).getByText(t('level.next', { need: t.plural('level.gap.rounds', left) }))).toBeInTheDocument();
  });

  it('offers all eight singing levels and excludes compounds from custom singing', async () => {
    seedSettings({ practice: 'sing', singLevel: 1 });
    const { user } = renderApp();
    await openSetup(user, t('level.n', { n: 1 }));
    const sheet = setupList(en['start.level']);
    expect(sheet.getAllByRole('radio')).toHaveLength(LEVEL_NUMBERS.length + 1);
    await user.click(sheet.getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) }));
    const intervals = within(picker(loadSettings().singCustomIntervals.length));
    expect(intervals.queryByRole('checkbox', { name: en['interval.P12.name'] })).not.toBeInTheDocument();
    expect(intervals.getByRole('checkbox', { name: en['interval.P1.name'] })).toBeInTheDocument();
  });
});

describe('header wordmark', () => {
  it('reads as the plain app name, without the styled "B" + "ears" parts', () => {
    renderApp();
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1 })).toHaveAccessibleName(en['app.name']);
  });
});
