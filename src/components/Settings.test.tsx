import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DICTIONARIES } from '../i18n/translations';
import { loadSettings } from '../storage';
import { dialog, headerButton, renderApp, trainingStart } from '../test/app';
import { engine } from '../test/audio';
import { en } from '../test/i18n';
import { question, questions } from '../test/questions';
import { seedSettings } from '../test/seed';

const it_ = DICTIONARIES.it;

describe('settings', () => {
  it('switching the language re-renders the app in Italian and persists it', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('radio', { name: en['language.it'] }));

    expect(dialog(it_['settings.title'])).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: it_['pager.train'] })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('it');
    expect(loadSettings().language).toBe('it');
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
    await user.click(sheet.getByRole('radio', { name: en['timbre.sine'] }));
    const expected = { volume: 0.4, duration: 1.5, timbre: 'sine' };
    expect(loadSettings()).toMatchObject({ volume: 0.4, noteDuration: 1.5, timbre: 'sine' });

    await user.click(sheet.getByRole('button', { name: en['settings.testSound'] }));
    expect(engine.playNote).toHaveBeenLastCalledWith(60, expected);

    await user.click(screen.getByRole('button', { name: en['settings.close'] }));
    await user.click(trainingStart());
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 64, 'ascending', expected);
  });
});
