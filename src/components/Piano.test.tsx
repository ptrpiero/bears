import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n';
import { FIRST_KEY, intervalBetween, LAST_KEY, MIDDLE_C } from '../logic/piano';
import { noteName } from '../logic/singing';
import { homePage, renderApp } from '../test/app';
import { engine } from '../test/audio';
import { en, t } from '../test/i18n';
import { question, questions } from '../test/questions';
import { seedSettings } from '../test/seed';
import { sanitizeSettings } from '../storage';
import Piano from './Piano';

const keyboard = () => within(within(homePage(en['pager.piano'])).getByRole('group', { name: en['piano.keyboard'] }));
const key = (midi: number) => keyboard().getByRole('button', { name: noteName(midi, 'en') });

/** Holds two keys at once, as two fingers would. */
function pressTogether(a: number, b: number): void {
  fireEvent.pointerDown(key(a), { pointerType: 'touch' });
  fireEvent.pointerDown(key(b), { pointerType: 'touch' });
}

function readout(a: number, b: number): string {
  const held = intervalBetween(a, b);
  if (!held) throw new Error('same key');
  const name = t(`interval.${held.intervalId}.name`);
  return held.octaves > 0 ? `${name} ${t('piano.plusOctaves', { n: held.octaves })}` : name;
}

describe('piano', () => {
  it('names the two keys pressed and their interval', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));
    pressTogether(60, 64);
    expect(engine.startHeldNote).toHaveBeenCalledTimes(2);
    const page = within(homePage(en['pager.piano']));
    expect(page.getByText(`${noteName(60, 'en')} – ${noteName(64, 'en')}`)).toBeInTheDocument();
    expect(page.getByText(readout(60, 64))).toBeInTheDocument();
    expect(key(60)).toHaveAttribute('aria-pressed', 'true');
  });

  it('names compound intervals as interval plus octaves', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 76);
    const page = within(homePage(en['pager.piano']));
    expect(readout(60, 76)).toBe(`${t('interval.M3.name')} ${t('piano.plusOctaves', { n: 1 })}`);
    expect(page.getByText(readout(60, 76))).toBeInTheDocument();
  });

  it('replays the last question of the latest exercise from its chip', async () => {
    seedSettings({ practice: 'choose' });
    questions.push(question('M3', 57, 'descending'));
    const { user } = renderApp();
    const chipName = t('piano.replayLast', { name: t('interval.M3.name') });
    expect(screen.queryByRole('button', { name: chipName })).not.toBeInTheDocument();

    await user.click(within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] }));
    await user.click(screen.getByRole('button', { name: t('interval.M3.name') }));
    await user.click(screen.getByRole('button', { name: en['exercise.home'] }));
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));

    const plays = engine.playInterval.mock.calls.length;
    await user.click(within(homePage(en['pager.piano'])).getByRole('button', { name: chipName }));
    expect(engine.playInterval).toHaveBeenCalledTimes(plays + 1);
    expect(engine.playInterval).toHaveBeenLastCalledWith(57, 53, 'descending', expect.anything());
    expect(
      within(homePage(en['pager.piano'])).getByText(`${noteName(53, 'en')} – ${noteName(57, 'en')}`),
    ).toBeInTheDocument();
  });

  it('releases the held keys when the window loses focus, keeping the readout', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 67);
    const notes = engine.startHeldNote.mock.results.map((r) => r.value as ReturnType<typeof engine.startHeldNote>);
    expect(notes).toHaveLength(2);
    for (const note of notes) expect(note?.release).not.toHaveBeenCalled();

    fireEvent.blur(window);
    for (const note of notes) expect(note?.release).toHaveBeenCalledTimes(1);
    expect(key(60)).toHaveAttribute('aria-pressed', 'false');
    expect(key(67)).toHaveAttribute('aria-pressed', 'false');
    expect(within(homePage(en['pager.piano'])).getByText(readout(60, 67))).toBeInTheDocument();
  });

  it('releasing a key stops only that note', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 64);
    const [first, second] = engine.startHeldNote.mock.results.map((r) => r.value as ReturnType<typeof engine.startHeldNote>);
    fireEvent.pointerUp(key(60), { pointerType: 'touch' });
    expect(first?.release).toHaveBeenCalledTimes(1);
    expect(second?.release).not.toHaveBeenCalled();
    expect(key(64)).toHaveAttribute('aria-pressed', 'true');
  });

  it('the keys are in pitch order and the keyboard is one tab stop', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));
    const keys = keyboard().getAllByRole('button');
    expect(keys).toHaveLength(LAST_KEY - FIRST_KEY + 1);
    expect(keys.map((k) => k.getAttribute('aria-label'))).toEqual(
      Array.from({ length: keys.length }, (_, i) => noteName(FIRST_KEY + i, 'en')),
    );
    expect(keys.filter((k) => k.tabIndex === 0)).toEqual([key(MIDDLE_C)]);
  });

  it('the last key played is the tab stop', () => {
    seedSettings();
    renderApp();
    fireEvent.pointerDown(key(67), { pointerType: 'touch' });
    fireEvent.pointerUp(key(67), { pointerType: 'touch' });
    expect(key(67).tabIndex).toBe(0);
    expect(key(MIDDLE_C).tabIndex).toBe(-1);
  });
});

/**
 * Keyboard focus needs the piano page in view, which the pager decides from the scroll position:
 * happy-dom has no layout, so these tests render the piano alone (the page is `inert` in the app).
 */
describe('piano keyboard navigation', () => {
  function renderPiano() {
    const user = userEvent.setup();
    render(
      <I18nProvider preference="en">
        <button type="button">{en['stats.open']}</button>
        <Piano settings={sanitizeSettings({})} active lastQuestion={null} />
        <button type="button">{en['themes.open']}</button>
      </I18nProvider>,
    );
    const group = within(screen.getByRole('group', { name: en['piano.keyboard'] }));
    return {
      user,
      keys: () => group.getAllByRole('button'),
      key: (midi: number) => group.getByRole('button', { name: noteName(midi, 'en') }),
    };
  }

  it('Tab enters the keyboard on middle C and leaves it in one step', async () => {
    const { user, key } = renderPiano();
    await user.tab();
    await user.tab();
    expect(key(MIDDLE_C)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: en['themes.open'] })).toHaveFocus();
    await user.tab({ shift: true });
    expect(key(MIDDLE_C)).toHaveFocus();
  });

  it('arrows move by semitone, Page Up/Down by octave, Home/End to the ends', async () => {
    const { user, key, keys } = renderPiano();
    act(() => key(MIDDLE_C).focus());
    const steps: [string, number][] = [
      ['{ArrowRight}', MIDDLE_C + 1],
      ['{ArrowLeft}{ArrowLeft}', MIDDLE_C - 1],
      ['{PageUp}', MIDDLE_C + 11],
      ['{PageDown}{PageDown}', MIDDLE_C - 13],
      ['{Home}', FIRST_KEY],
      ['{ArrowLeft}', FIRST_KEY],
      ['{End}', LAST_KEY],
      ['{ArrowRight}', LAST_KEY],
    ];
    for (const [typed, midi] of steps) {
      await user.keyboard(typed);
      expect(key(midi), typed).toHaveFocus();
      expect(key(midi).tabIndex, typed).toBe(0);
    }
    expect(keys().filter((k) => k.tabIndex === 0)).toHaveLength(1);
    expect(engine.startHeldNote).not.toHaveBeenCalled();

    await user.keyboard('{ArrowLeft}{Enter}');
    expect(engine.startHeldNote).toHaveBeenLastCalledWith(LAST_KEY - 1, expect.anything());
  });
});
