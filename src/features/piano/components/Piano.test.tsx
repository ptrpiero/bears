import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n';
import { FIRST_KEY, HIGHEST_BASE_C, intervalBetween, LAST_KEY, LOWEST_BASE_C, MIDDLE_C } from '../../../core/music/logic/piano';
import * as format from '../../../core/i18n/format';
import { pianoIntervalName, semitoneLabel } from '../../../core/i18n/labels';
import { answerButton, homePage, renderApp } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { question, questions } from '../../../test/questions';
import { seedSettings } from '../../../test/seed';
import { sanitizeSettings } from '../../../core/settings/logic/settings';
import Piano, { type PianoReplay } from './Piano';

const keyboard = () => within(within(homePage(en['pager.piano'])).getByRole('group', { name: en['piano.keyboard'] }));
const key = (midi: number) => keyboard().getByRole('button', { name: spokenNoteName(midi) });

/** Holds two keys at once, as two fingers would. */
function pressTogether(a: number, b: number): void {
  fireEvent.pointerDown(key(a), { pointerType: 'touch' });
  fireEvent.pointerDown(key(b), { pointerType: 'touch' });
}

function readout(a: number, b: number): string {
  const held = intervalBetween(a, b);
  if (!held) throw new Error('same key');
  return pianoIntervalName(t, held);
}

/** The badges of the notes played, in the reading card. */
const badges = (...notes: number[]) =>
  notes.flatMap((midi) => screen.getAllByText(format.noteName(midi, 'en')).filter((el) => !el.closest('button')));

describe('piano', () => {
  it('says what to do until a key is played', () => {
    seedSettings();
    renderApp();
    const page = within(homePage(en['pager.piano']));
    expect(page.getByText(en['piano.empty'])).toBeInTheDocument();
    fireEvent.pointerDown(key(60), { pointerType: 'touch' });
    expect(page.queryByText(en['piano.empty'])).not.toBeInTheDocument();
    expect(badges(60)).toHaveLength(1);
  });

  it('names the two keys pressed and their interval', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));
    pressTogether(60, 64);
    expect(engine.startHeldNote).toHaveBeenCalledTimes(2);
    const page = within(homePage(en['pager.piano']));
    expect(badges(60, 64)).toHaveLength(2);
    expect(page.getByText(readout(60, 64))).toBeInTheDocument();
    expect(page.getByText(semitoneLabel(t, 4))).toBeInTheDocument();
    expect(key(60)).not.toHaveAttribute('aria-pressed');
    expect(key(60)).toHaveClass('bg-accent');
  });

  it('names a compound with its own label', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 73);
    const page = within(homePage(en['pager.piano']));
    expect(readout(60, 73)).toBe(t('piano.compound.13'));
    expect(page.getByText(readout(60, 73))).toBeInTheDocument();
  });

  it('replays the last question of the latest exercise from its chip', async () => {
    seedSettings({ practice: 'choose' });
    questions.push(question('M3', 57, 'descending'));
    const { user } = renderApp();
    const chipName = t('piano.replayLast', { name: t('interval.M3.name') });
    expect(screen.queryByRole('button', { name: chipName })).not.toBeInTheDocument();

    await user.click(within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] }));
    await user.click(answerButton('M3'));
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));

    const scroller = homePage(en['pager.piano']).parentElement!;
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
    act(() => {
      scroller.scrollLeft = 200;
      fireEvent.scroll(scroller);
    });

    const plays = engine.playInterval.mock.calls.length;
    await user.click(within(homePage(en['pager.piano'])).getByRole('button', { name: chipName }));
    expect(engine.playInterval).toHaveBeenCalledTimes(plays + 1);
    expect(engine.playInterval).toHaveBeenLastCalledWith(57, 53, 'descending', expect.anything());
    expect(badges(53, 57)).toHaveLength(2);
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
    expect(key(60)).toHaveClass('bg-white');
    expect(key(67)).toHaveClass('bg-white');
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
    expect(key(64)).toHaveClass('bg-accent');
  });

  it('the keys are in pitch order and the keyboard is one tab stop', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));
    const keys = keyboard().getAllByRole('button');
    expect(keys).toHaveLength(LAST_KEY - FIRST_KEY + 1);
    expect(keys.map((k) => k.getAttribute('aria-label'))).toEqual(
      Array.from({ length: keys.length }, (_, i) => spokenNoteName(FIRST_KEY + i)),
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
        <Piano settings={sanitizeSettings({})} active />
        <button type="button">{en['app.settings']}</button>
      </I18nProvider>,
    );
    const group = within(screen.getByRole('group', { name: en['piano.keyboard'] }));
    return {
      user,
      keys: () => group.getAllByRole('button'),
      key: (midi: number) => group.getByRole('button', { name: spokenNoteName(midi) }),
    };
  }

  it('Tab enters the keyboard on middle C and leaves it in one step', async () => {
    const { user, key } = renderPiano();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: en['piano.octaveDown'] })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: en['piano.octaveUp'] })).toHaveFocus();
    await user.tab();
    expect(key(MIDDLE_C)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: en['app.settings'] })).toHaveFocus();
    await user.tab({ shift: true });
    expect(key(MIDDLE_C)).toHaveFocus();
  });

  it('exposes a single named keyboard and names every white key, each C with its octave', () => {
    const { key } = renderPiano();
    expect(screen.getAllByRole('group', { name: en['piano.keyboard'] })).toHaveLength(1);
    expect(screen.queryByRole('region', { name: en['piano.keyboard'] })).toBeNull();
    for (let midi = LOWEST_BASE_C; midi <= LAST_KEY; midi += 12) {
      const button = key(midi);
      const label = within(button).getByText(format.noteName(midi, 'en'));
      expect(label).toHaveAttribute('aria-hidden', 'true');
      if (midi === MIDDLE_C) expect(label).toHaveClass('underline', 'decoration-accent-key');
      else expect(label).not.toHaveClass('underline');
      expect(button).not.toHaveAttribute('aria-pressed');
    }
    expect(key(62)).toHaveTextContent(/^D$/);
    expect(key(61)).toBeEmptyDOMElement();
  });

  it('plays physical positions on AZERTY and ignores modified keys and inputs', () => {
    renderPiano();
    fireEvent.keyDown(window, { key: 'a', code: 'KeyQ' });
    fireEvent.keyDown(window, { key: 'q', code: 'KeyA', ctrlKey: true });
    const dialog = document.createElement('dialog');
    const input = document.createElement('input');
    dialog.append(input);
    document.body.append(dialog);
    try {
      fireEvent.keyDown(input, { key: 'q', code: 'KeyA' });
      fireEvent.keyDown(dialog, { key: 'z', code: 'KeyX' });
      expect(engine.startHeldNote).not.toHaveBeenCalled();
      expect(screen.getByRole('status')).not.toHaveTextContent(en['piano.base'].split('{note}')[0]!);
    } finally {
      dialog.remove();
    }
    fireEvent.keyDown(window, { key: 'q', code: 'KeyA' });
    expect(engine.startHeldNote).toHaveBeenCalledExactlyOnceWith(MIDDLE_C, expect.anything());
    fireEvent.keyUp(window, { key: 'q', code: 'KeyA' });
  });

  it('moves the reference, announces it and keeps the old pitch until its key is released', async () => {
    const { user, key } = renderPiano();
    const up = screen.getByRole('button', { name: en['piano.octaveUp'] });
    const down = screen.getByRole('button', { name: en['piano.octaveDown'] });
    expect(up).toHaveAttribute('aria-keyshortcuts', 'X');
    expect(down).toHaveAttribute('aria-keyshortcuts', 'Z');
    fireEvent.keyDown(window, { key: 'q', code: 'KeyA' });
    const old = engine.startHeldNote.mock.results[0]?.value;
    await user.click(up);
    expect(within(key(MIDDLE_C + 12)).getByText(format.noteName(MIDDLE_C + 12, 'en'))).toHaveClass('underline');
    expect(within(key(MIDDLE_C)).getByText(format.noteName(MIDDLE_C, 'en'))).not.toHaveClass('underline');
    expect(screen.getByRole('status')).toHaveTextContent(t('piano.base', { note: spokenNoteName(MIDDLE_C + 12) }));
    fireEvent.keyUp(window, { key: 'q', code: 'KeyA', shiftKey: true });
    expect(old?.release).toHaveBeenCalledTimes(1);
    await user.keyboard('[KeyA]');
    expect(engine.startHeldNote).toHaveBeenLastCalledWith(MIDDLE_C + 12, expect.anything());
    fireEvent.keyDown(window, { key: 'w', code: 'KeyZ' });
    expect(within(key(MIDDLE_C)).getByText(format.noteName(MIDDLE_C, 'en'))).toHaveClass('underline');
    for (let i = MIDDLE_C; i <= HIGHEST_BASE_C; i += 12) await user.click(up);
    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(within(key(HIGHEST_BASE_C)).getByText(format.noteName(HIGHEST_BASE_C, 'en'))).toHaveClass('underline');
    for (let i = HIGHEST_BASE_C; i >= LOWEST_BASE_C; i -= 12) await user.click(down);
    expect(down).toHaveAttribute('aria-disabled', 'true');
    expect(within(key(LOWEST_BASE_C)).getByText(format.noteName(LOWEST_BASE_C, 'en'))).toHaveClass('underline');
  });

  it('announces one sentence for two sequential taps and replaces it on the third', () => {
    const { key } = renderPiano();
    const tap = (midi: number) => {
      fireEvent.pointerDown(key(midi), { pointerType: 'touch' });
      fireEvent.pointerUp(key(midi), { pointerType: 'touch' });
    };
    tap(61);
    tap(64);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveAttribute('aria-atomic', 'true');
    for (const midi of [61, 64]) expect(within(status).getByText(format.noteName(midi, 'en')).closest('[aria-hidden]')).toHaveAttribute('aria-hidden', 'true');
    const phrase = t('piano.reading', { low: spokenNoteName(61), high: spokenNoteName(64), interval: `${readout(61, 64)}, ${semitoneLabel(t, 3)}` });
    expect(within(status).getByText(phrase)).toHaveClass('sr-only');
    tap(67);
    expect(within(status).queryByText(phrase)).toBeNull();
    expect(within(status).getByText(spokenNoteName(67))).toHaveClass('sr-only');
  });

  it('plays a momentary note on assistive activation without pointer or key events', () => {
    const { key } = renderPiano();
    fireEvent.click(key(MIDDLE_C), { detail: 0 });
    expect(engine.startHeldNote).toHaveBeenCalledExactlyOnceWith(MIDDLE_C, expect.anything());
    expect(engine.startHeldNote.mock.results[0]?.value?.release).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(spokenNoteName(MIDDLE_C));
  });

  it('stops the descriptor that started the replay when the Piano unmounts', async () => {
    const user = userEvent.setup();
    const start = vi.fn();
    const stop = vi.fn();
    const nextStop = vi.fn();
    const replay: PianoReplay = {
      label: t('interval.M3.name'), onReplay: start, onStop: stop, keys: [MIDDLE_C, MIDDLE_C + 4],
    };
    const settings = sanitizeSettings({});
    const piano = (descriptor: PianoReplay) => (
      <I18nProvider preference="en"><Piano settings={settings} active replay={descriptor} /></I18nProvider>
    );
    const { rerender, unmount } = render(piano(replay));
    await user.click(screen.getByRole('button', { name: t('piano.replayLast', { name: replay.label }) }));
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: spokenNoteName(MIDDLE_C) })).toHaveClass('ring-accent-key');
    rerender(piano({ ...replay, onStop: nextStop }));
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(nextStop).not.toHaveBeenCalled();
  });

  it('recomputes only the affected key labels when a note is pressed', () => {
    const names = vi.spyOn(format, 'spokenNoteName');
    const visibleNames = vi.spyOn(format, 'noteName');
    const { key } = renderPiano();
    const middleC = key(MIDDLE_C);
    names.mockClear();
    visibleNames.mockClear();
    fireEvent.pointerDown(middleC, { pointerType: 'touch' });
    expect(engine.startHeldNote).toHaveBeenCalledExactlyOnceWith(MIDDLE_C, expect.anything());
    expect(names).toHaveBeenCalled();
    expect(names.mock.calls.map(([midi]) => midi)).toEqual([MIDDLE_C, MIDDLE_C]);
    expect(visibleNames.mock.calls.map(([midi]) => midi)).toEqual([MIDDLE_C, MIDDLE_C]);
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
