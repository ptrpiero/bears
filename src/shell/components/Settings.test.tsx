import { act, fireEvent, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { describe, expect, it } from 'vitest';
import { LANGUAGE_CHOICES, LANGUAGE_NAMES, localeOf, translate } from '../../core/i18n/translations';
import { DICTIONARIES } from '../../test/dictionaries';
import { MODES, SING_MODES } from '../../core/intervals/logic/modes';
import { effectiveTolerance, TOLERANCE_DEFAULT, TOLERANCE_MAX, TOLERANCE_MIN } from '../../core/singing/logic/singing';
import { MAX_POINTS } from '../../core/singing/logic/points';
import { loadSettings } from '../../core/storage/storage';
import { SOURCE_URL } from './Privacy';
import { answerButton, dialog, headerButton, renderApp, trainingStart } from '../../test/app';
import { engine } from '../../test/audio';
import { en, t } from '../../test/i18n';
import { question, questions } from '../../test/questions';
import { seedSettings } from '../../test/seed';

const it_ = DICTIONARIES.it;

describe('settings', () => {
  it('groups the settings, with the setup and the privacy notice last', async () => {
    seedSettings({ practice: 'sing' });
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    const sheet = within(dialog(en['settings.title']));
    const groups = sheet.getAllByRole('group').map((group) => within(group).getByRole('heading').textContent);
    expect(groups).toEqual([en['settings.look'], en['settings.sound'], en['settings.practice'], en['settings.singing'], en['settings.language']]);
    expect(sheet.getAllByRole('button').slice(-2).map((button) => button.textContent)).toEqual([en['settings.setup'], en['privacy.open']]);
  });

  it('offers Auto, then every language by its own name, marked with its language', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    const select = within(dialog(en['settings.title'])).getByRole('combobox', { name: en['settings.language'] });
    const options = within(select).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(
      LANGUAGE_CHOICES.map((id) => (id === 'system' ? en['language.system'] : LANGUAGE_NAMES[id])),
    );
    expect(options.map((o) => o.getAttribute('lang'))).toEqual(
      LANGUAGE_CHOICES.map((id) => (id === 'system' ? null : localeOf(id).tag)),
    );
    expect(select).toHaveDisplayValue(LANGUAGE_NAMES.en);
  });

  it('offers and persists all three note spellings inside Language', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    const language = within(dialog(en['settings.title'])).getByRole('group', { name: en['settings.language'] });
    const group = within(language).getByRole('radiogroup', { name: en['settings.noteNames'] });
    expect(group).toHaveAccessibleDescription(en['settings.noteNamesHelp']);
    const choices = within(group);
    expect(choices.getAllByRole('radio')).toHaveLength(3);
    expect(choices.getByRole('radio', { name: en['settings.accidentalsAuto'] })).toBeChecked();
    await user.click(choices.getByRole('radio', { name: en['settings.flats'] }));
    expect(loadSettings().accidentals).toBe('flat');
    await user.click(choices.getByRole('radio', { name: en['settings.sharps'] }));
    expect(loadSettings().accidentals).toBe('sharp');
    await user.keyboard('{ArrowLeft}');
    const standard = choices.getByRole('radio', { name: en['settings.accidentalsAuto'] });
    expect(standard).toHaveFocus();
    expect(standard).toBeChecked();
    expect(loadSettings().accidentals).toBe('auto');
  });

  it('numbers follow the language: the note length with a decimal comma in Italian', async () => {
    seedSettings({ language: 'it', noteDuration: 0.9 });
    const { user } = renderApp();
    await user.click(headerButton(it_['app.settings']));
    const sheet = within(dialog(it_['settings.title']));
    expect(sheet.getByText(translate('it', 'settings.durationValue', { value: '0,9' }))).toBeInTheDocument();
    expect(sheet.getByRole('slider', { name: it_['settings.duration'] })).toHaveAttribute(
      'aria-valuetext',
      translate('it', 'settings.durationText', { value: '0,9' }),
    );
  });

  it('switching the language re-renders the app in Italian and persists it', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    await user.selectOptions(within(dialog(en['settings.title'])).getByRole('combobox', { name: en['settings.language'] }), LANGUAGE_NAMES.it);

    expect(dialog(it_['settings.title'])).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: it_['pager.train'] })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('it');
    expect(loadSettings().language).toBe('it');
  });

  it('Auto follows the browser language again, also when it changes', async () => {
    seedSettings({ language: 'it' });
    const languages = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    const { user } = renderApp();
    await user.click(headerButton(it_['app.settings']));
    await user.selectOptions(within(dialog(it_['settings.title'])).getByRole('combobox', { name: it_['settings.language'] }), it_['language.system']);

    expect(document.documentElement.lang).toBe('en');
    expect(loadSettings().language).toBe('system');
    expect(within(dialog(en['settings.title'])).getByRole('combobox', { name: en['settings.language'] })).toHaveDisplayValue(en['language.system']);

    languages.mockReturnValue(['it-IT', 'en']);
    act(() => {
      window.dispatchEvent(new Event('languagechange'));
    });
    expect(dialog(it_['settings.title'])).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('it');
  });
});

describe('sound settings', () => {
  it('volume, note length and timbre reach the audio engine', async () => {
    seedSettings({ practice: 'choose', volume: 0.7, noteDuration: 0.9, timbre: 'piano' });
    questions.push(question('M3', 60));
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    const sheet = within(dialog(en['settings.title']));
    fireEvent.change(sheet.getByRole('slider', { name: en['settings.volume'] }), { target: { value: '40' } });
    fireEvent.change(sheet.getByRole('slider', { name: en['settings.duration'] }), { target: { value: '1.5' } });
    await user.selectOptions(sheet.getByRole('combobox', { name: en['settings.timbre'] }), en['timbre.sine']);
    const expected = { volume: 0.4, duration: 1.5, timbre: 'sine' };
    expect(loadSettings()).toMatchObject({ volume: 0.4, noteDuration: 1.5, timbre: 'sine' });

    await user.click(sheet.getByRole('button', { name: en['settings.testSound'] }));
    expect(engine.playNote).toHaveBeenLastCalledWith(60, expected);

    await user.click(screen.getByRole('button', { name: en['settings.close'] }));
    await user.click(trainingStart());
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 64, 'ascending', expected);
  });
});

/** Calls that make a sound: none of them may happen while a question waits for the play button. */
const playCalls = () =>
  engine.playInterval.mock.calls.length +
  engine.playNote.mock.calls.length +
  engine.playSequence.mock.calls.length +
  engine.playSchedule.mock.calls.length;

describe('play the question on tap (autoPlay off)', () => {
  it('listening: Start and Next play nothing until the play button, which gets the focus', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    questions.push(question('M3', 60, 'ascending'), question('P5', 62, 'descending'));
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    const sheet = within(dialog(en['settings.title']));
    expect(sheet.getByRole('radio', { name: en['settings.autoPlayOn'] })).toBeChecked();
    await user.click(sheet.getByRole('radio', { name: en['settings.autoPlayOff'] }));
    expect(loadSettings().autoPlay).toBe(false);
    await user.click(screen.getByRole('button', { name: en['settings.close'] }));

    await user.click(trainingStart());
    expect(playCalls()).toBe(0);
    const play = screen.getByRole('button', { name: en['exercise.play'] });
    expect(play).toHaveFocus();
    await user.click(play);
    expect(engine.playInterval).toHaveBeenCalledTimes(1);
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 64, 'ascending', expect.anything());

    await user.click(answerButton('M3'));
    await user.click(screen.getByRole('button', { name: new RegExp(en['exercise.next']) }));
    expect(engine.playInterval).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: en['exercise.play'] })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en['exercise.play'] }));
    expect(engine.playInterval).toHaveBeenCalledTimes(2);
    expect(engine.playInterval).toHaveBeenLastCalledWith(62, 55, 'descending', expect.anything());
  });

  it('singing: Start and Skip play no start note until its button, which gets the focus', async () => {
    seedSettings({ practice: 'sing', singLevel: 1, autoPlay: false });
    questions.push(question('M2', 60, 'ascending'), question('M2', 64, 'ascending'));
    const { user } = renderApp();

    await user.click(trainingStart());
    expect(playCalls()).toBe(0);
    const listen = screen.getByRole('button', { name: en['sing.listen'] });
    expect(listen).toHaveFocus();
    await user.click(listen);
    expect(engine.playNote).toHaveBeenCalledTimes(1);
    expect(engine.playNote).toHaveBeenLastCalledWith(60, expect.anything());

    await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
    expect(engine.playNote).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: en['sing.listen'] })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en['sing.listen'] }));
    expect(engine.playNote).toHaveBeenLastCalledWith(64, expect.anything());
  });

  it('with autoPlay on (the default) Start and Next play at once', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    questions.push(question('M3', 60, 'ascending'), question('P5', 62, 'ascending'));
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(engine.playInterval).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: new RegExp(en['exercise.replay']) })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
    expect(engine.playInterval).toHaveBeenCalledTimes(2);
    expect(engine.playInterval).toHaveBeenLastCalledWith(62, 69, 'ascending', expect.anything());
  });
});

/** Opens the settings sheet. */
async function openSettings(user: ReturnType<typeof renderApp>['user']) {
  await user.click(headerButton(en['app.settings']));
  return within(dialog(en['settings.title']));
}

/** A `beforeinstallprompt` event as Chromium sends it. */
function installPromptEvent() {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome: 'accepted' as const }),
  });
  return event;
}

describe('install card', () => {
  it('appears when the browser offers the install, and installs once', async () => {
    seedSettings();
    const { user } = renderApp();
    let sheet = await openSettings(user);
    expect(sheet.queryByRole('button', { name: en['settings.install'] })).not.toBeInTheDocument();

    const event = installPromptEvent();
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    sheet = within(dialog(en['settings.title']));
    await user.click(sheet.getByRole('button', { name: en['settings.install'] }));
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(sheet.queryByRole('button', { name: en['settings.install'] })).not.toBeInTheDocument();
  });

  it('disappears once the app is installed', async () => {
    seedSettings();
    const { user } = renderApp();
    act(() => {
      window.dispatchEvent(installPromptEvent());
    });
    const sheet = await openSettings(user);
    expect(sheet.getByRole('button', { name: en['settings.install'] })).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(sheet.queryByRole('button', { name: en['settings.install'] })).not.toBeInTheDocument();
  });
});

describe('exercise settings', () => {
  const directionGroup = (sheet: ReturnType<typeof within>) => sheet.queryByRole('radiogroup', { name: en['start.direction'] });
  const directionOptions = (group: HTMLElement) => within(group).getAllByRole('radio').map((r) => r.closest('label')?.textContent);

  it('offers direction only for custom levels in either practice', async () => {
    seedSettings({ practice: 'choose' });
    let view = renderApp();
    expect(directionGroup(await openSettings(view.user))).toBeNull();
    view.unmount();

    seedSettings({ practice: 'choose', level: 'custom' });
    view = renderApp();
    let group = directionGroup(await openSettings(view.user));
    expect(group).not.toBeNull();
    expect(directionOptions(group as HTMLElement)).toEqual(MODES.map((m) => en[`mode.${m}`]));
    view.unmount();

    seedSettings({ practice: 'sing', singLevel: 2 });
    view = renderApp();
    expect(directionGroup(await openSettings(view.user))).toBeNull();
    view.unmount();

    seedSettings({ practice: 'sing', singLevel: 'custom' });
    view = renderApp();
    group = directionGroup(await openSettings(view.user));
    expect(directionOptions(group as HTMLElement)).toEqual(SING_MODES.map((m) => en[`mode.${m}`]));
  });

  it.each([1, 'custom'] as const)('switches singing tolerance for level %s', async singLevel => {
    seedSettings({ practice: 'sing', singLevel });
    const { user } = renderApp();
    const sheet = await openSettings(user);
    const modes = sheet.getByRole('radiogroup', { name: en['settings.tolerance'] });
    const automatic = within(modes).getByRole('radio', { name: en['settings.toleranceAuto'] });
    const manual = within(modes).getByRole('radio', { name: en['settings.toleranceManual'] });
    const slider = sheet.getByRole('slider', { name: en['settings.tolerance'] });
    const autoValue = effectiveTolerance('auto', singLevel);

    expect(modes).toHaveAccessibleDescription(t('settings.toleranceHelp', { n: TOLERANCE_DEFAULT }));
    expect(automatic).toBeChecked();
    expect(loadSettings().tolerance).toBe('auto');
    expect(slider).toBeDisabled();
    expect(slider).toHaveValue(String(autoValue));
    expect(slider).toHaveAttribute('min', String(TOLERANCE_MIN));
    expect(slider).toHaveAttribute('max', String(TOLERANCE_MAX));

    await user.click(manual);
    expect(manual).toBeChecked();
    expect(slider).toBeEnabled();
    expect(loadSettings().tolerance).toBe(autoValue);
    fireEvent.change(slider, { target: { value: String(TOLERANCE_MAX) } });
    expect(slider).toHaveAttribute('aria-valuetext', t('settings.toleranceValue', { n: TOLERANCE_MAX }));
    expect(loadSettings().tolerance).toBe(TOLERANCE_MAX);

    await user.click(automatic);
    expect(slider).toBeDisabled();
    expect(slider).toHaveValue(String(autoValue));
    expect(loadSettings().tolerance).toBe('auto');
  });

  it('singing unguided turns the live guide into a hint', async () => {
    seedSettings({ practice: 'sing', singLevel: 1, singGuide: true });
    questions.push(question('M2', 62));
    const { user } = renderApp();
    const sheet = await openSettings(user);
    expect(sheet.getByRole('radio', { name: en['settings.guideOn'] })).toBeChecked();
    await user.click(sheet.getByRole('radio', { name: en['settings.guideOff'] }));
    expect(loadSettings().singGuide).toBe(false);
    await user.click(screen.getByRole('button', { name: en['settings.close'] }));
    await user.click(trainingStart());
    expect(screen.getByRole('button', { name: en['sing.aidGuide'] })).toBeInTheDocument();
  });

  it('singing guided starts with the live guide on, and turning it off and on costs nothing', async () => {
    seedSettings({ practice: 'sing', singLevel: 1, singGuide: true });
    questions.push(question('M2', 62));
    const { user } = renderApp();
    await user.click(trainingStart());
    const guide = screen.getByRole('button', { name: en['sing.aidGuide'] });
    expect(guide).toHaveAttribute('aria-pressed', 'true');
    await user.click(guide);
    expect(guide).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('img', { name: en['sing.guide'] })).not.toBeInTheDocument();
    await user.click(guide);
    expect(screen.getByRole('img', { name: en['sing.guide'] })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: t.plural('sing.stars', MAX_POINTS) })).toBeInTheDocument();
  });
});

describe('privacy notice', () => {
  it('opens from Settings and closes back to Settings', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['privacy.open'] }));

    const notice = dialog(en['privacy.title']);
    expect(within(notice).getByText(en['privacy.mic'])).toBeInTheDocument();
    expect(within(notice).getByText(en['privacy.analytics'])).toBeInTheDocument();
    expect(within(notice).getByText(t('privacy.storage', { reset: en['stats.reset'] }))).toBeInTheDocument();
    // The public repository opens in a new tab, without passing the opener or the referrer on.
    const source = within(notice).getByRole('link', { name: SOURCE_URL.replace('https://', '') });
    expect(source).toHaveAttribute('href', SOURCE_URL);
    expect(source).toHaveAttribute('target', '_blank');
    expect(source).toHaveAttribute('rel', 'noopener noreferrer');

    await user.click(within(notice).getByRole('button', { name: en['privacy.close'] }));
    // Closed dialogs are not in the accessibility tree; Settings stays open underneath.
    expect(screen.queryByRole('dialog', { name: en['privacy.title'] })).not.toBeInTheDocument();
    expect(dialog(en['settings.title'])).toBeInTheDocument();

    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['privacy.open'] }));
    expect(dialog(en['privacy.title'])).toBeInTheDocument();
  });
});
