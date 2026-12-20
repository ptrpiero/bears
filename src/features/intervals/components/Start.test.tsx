import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LEVEL_NUMBERS, MAX_LEVEL, MIN_CUSTOM_INTERVALS, resolveIntervals, resolveSingIntervals, SING_LEVELS } from '../../../core/intervals/logic/levels';
import { masteryWindow } from '../../../core/intervals/logic/mastery';
import { effectiveTolerance } from '../../../core/singing/logic/singing';
import { MODES, SING_MODES } from '../../../core/intervals/logic/modes';
import { toggleVoice, VOICES } from '../../../core/music/logic/voices';
import { loadSettings } from '../../../core/storage/storage';
import { chipName, dialog, homePage, renderApp } from '../../../test/app';
import { en, escapeRegExp, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedSettings, seedStats, TEST_NOW } from '../../../test/seed';

const training = () => within(homePage(en['pager.train']));
const intervalsTitle = (n: number) => t('intervals.title', { n });

describe('custom level', () => {
  it('"Custom" opens the interval sheet, which never goes below the minimum', async () => {
    seedSettings({ level: 1, customIntervals: ['M3', 'P5', 'P8'] });
    const { user } = renderApp();
    await user.click(training().getByRole('button', { name: chipName(t('level.n', { n: 1 })) }));
    await user.click(within(dialog(en['start.level'])).getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) }));

    let sheet = dialog(intervalsTitle(3));
    expect(loadSettings().level).toBe('custom');

    await user.click(within(sheet).getByRole('checkbox', { name: t('interval.P8.name') }));
    sheet = dialog(intervalsTitle(MIN_CUSTOM_INTERVALS));
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5']);
    const third = within(sheet).getByRole('checkbox', { name: t('interval.M3.name') });
    expect(third).toBeEnabled();
    expect(third).toHaveAttribute('aria-disabled', 'true');
    await user.click(third);
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5']);

    await user.click(within(sheet).getByRole('checkbox', { name: t('interval.m6.name') }));
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5', 'm6']);
  });

  it('picking "Custom" again while selected reopens the interval sheet', async () => {
    seedSettings({ level: 'custom', customIntervals: ['M3', 'P5', 'P8'] });
    const { user } = renderApp();
    // Closed dialogs are not in the accessibility tree.
    const intervalSheet = () => screen.queryByRole('dialog', { name: intervalsTitle(3) });
    const pickCustom = async () => {
      await user.click(training().getByRole('button', { name: chipName(en['level.custom']) }));
      await user.click(within(dialog(en['start.level'])).getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) }));
    };
    expect(intervalSheet()).not.toBeInTheDocument();

    await pickCustom();
    expect(intervalSheet()).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: en['start.level'] })).not.toBeInTheDocument();

    await user.click(within(dialog(intervalsTitle(3))).getByRole('button', { name: en['common.close'] }));
    expect(intervalSheet()).not.toBeInTheDocument();
    await pickCustom();
    expect(intervalSheet()).toBeInTheDocument();
    expect(loadSettings().level).toBe('custom');
  });
});

const practiceCard = (key: 'practice.choose' | 'practice.sing') =>
  within(training().getByRole('radiogroup', { name: en['start.practice'] })).getByRole('radio', { name: en[key] });
const voiceChip = (v: (typeof VOICES)[number]) =>
  within(training().getByRole('group', { name: en['start.voice'] })).getByRole('button', { name: en[`voice.${v}.name`] });
const modeChip = (mode: (typeof MODES)[number]) => training().queryByRole('button', { name: en[`mode.${mode}`] });

describe('training page', () => {
  it('warns about unsupported microphone capture when Sing is selected', () => {
    mic.unsupported = true;
    seedSettings({ practice: 'sing' });
    renderApp();
    expect(training().getByRole('alert')).toHaveTextContent(en['sing.micUnsupported']);
    expect(mic.starts).toBe(0);
  });

  it('the practice cards switch between listening and singing and persist the choice', async () => {
    seedSettings({ practice: 'choose' });
    const { user } = renderApp();
    expect(practiceCard('practice.choose')).toBeChecked();
    expect(training().queryByRole('group', { name: en['start.voice'] })).not.toBeInTheDocument();

    await user.click(practiceCard('practice.sing'));
    expect(practiceCard('practice.sing')).toBeChecked();
    expect(practiceCard('practice.choose')).not.toBeChecked();
    expect(loadSettings().practice).toBe('sing');
    expect(training().getByRole('heading', { name: en['start.title.sing'] })).toBeInTheDocument();
  });

  it('selecting a voice chip clears the measured range', async () => {
    seedSettings({ practice: 'sing', measuredRange: { low: 52, high: 70 } });
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: en['voice.A.name'] }));
    expect(loadSettings().measuredRange).toBeNull();
  });

  it('the voice chips toggle the voices, never leaving none', async () => {
    seedSettings({ practice: 'sing', voices: ['S'] });
    const { user } = renderApp();
    expect(voiceChip('S')).toHaveAttribute('aria-pressed', 'true');
    await user.click(voiceChip('A'));
    expect(loadSettings().voices).toEqual(toggleVoice(['S'], 'A'));
    expect(voiceChip('A')).toHaveAttribute('aria-pressed', 'true');

    await user.click(voiceChip('S'));
    expect(loadSettings().voices).toEqual(['A']);
    await user.click(voiceChip('A'));
    expect(loadSettings().voices).toEqual(['A']);
    expect(voiceChip('A')).toHaveAttribute('aria-pressed', 'true');
  });

  it('the direction chip opens the direction sheet, with harmonic only for listening', async () => {
    seedSettings({ practice: 'choose', level: 'custom', mode: 'ascending', singLevel: 2 });
    const { user } = renderApp();
    await user.click(modeChip('ascending') as HTMLElement);
    const sheet = within(dialog(en['start.direction']));
    expect(sheet.getAllByRole('radio')).toHaveLength(MODES.length);
    await user.click(sheet.getByRole('radio', { name: en['mode.harmonic'] }));
    expect(loadSettings().mode).toBe('harmonic');
    expect(modeChip('harmonic')).toBeInTheDocument();

    // Singing with a numbered level: the level decides the direction.
    await user.click(practiceCard('practice.sing'));
    expect(loadSettings().singLevel).not.toBe('custom');
    for (const m of MODES) expect(modeChip(m)).not.toBeInTheDocument();
  });

  it('with the custom sing level the direction chip offers the singing directions', async () => {
    seedSettings({ practice: 'sing', singLevel: 'custom', mode: 'descending' });
    const { user } = renderApp();
    await user.click(modeChip('descending') as HTMLElement);
    const sheet = within(dialog(en['start.direction']));
    expect(sheet.getAllByRole('radio')).toHaveLength(SING_MODES.length);
    expect(sheet.queryByRole('radio', { name: en['mode.harmonic'] })).not.toBeInTheDocument();
    await user.click(sheet.getByRole('radio', { name: en['mode.mixed'] }));
    expect(loadSettings().mode).toBe('mixed');
  });
});

describe('numbered interval levels', () => {
  it('offers eight listening levels with spoken hints and keeps the custom direction for later', async () => {
    seedSettings({ practice: 'choose', mode: 'descending' });
    const { user } = renderApp();
    expect(modeChip('descending')).not.toBeInTheDocument();
    await user.click(training().getByRole('button', { name: chipName(t('level.n', { n: 1 })) }));
    const sheet = within(dialog(en['start.level']));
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
    await user.click(training().getByRole('button', { name: chipName(t('level.n', { n: 1 })) }));
    const sheet = within(dialog(en['start.level']));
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
    await user.click(training().getByRole('button', { name: chipName(t('level.n', { n: 1 })) }));
    const left = masteryWindow('choose', resolveIntervals(1, []).length) - 1;
    expect(within(dialog(en['start.level'])).getByText(t('level.next', { need: t.plural('level.gap.rounds', left) }))).toBeInTheDocument();
  });

  it('offers all eight singing levels and excludes compounds from custom singing', async () => {
    seedSettings({ practice: 'sing', singLevel: 1 });
    const { user } = renderApp();
    await user.click(training().getByRole('button', { name: chipName(t('level.n', { n: 1 })) }));
    const sheet = within(dialog(en['start.level']));
    expect(sheet.getAllByRole('radio')).toHaveLength(LEVEL_NUMBERS.length + 1);
    await user.click(sheet.getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) }));
    const intervals = within(dialog(intervalsTitle(loadSettings().singCustomIntervals.length)));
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
