import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n';
import { createT } from '../../../core/i18n/translations';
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

/** The names of the keys that carry the mark of the computer keyboard's reference C. */
const markedKeys = (keys: readonly HTMLElement[]) =>
  keys.filter((button) => button.querySelector('[aria-hidden="true"]')).map((button) => button.getAttribute('aria-label'));

const overview = () => screen.getByRole('slider', { name: en['piano.view'] });
const WHITE_KEY = 44;
/** Scroll position of the keys with middle C at the left edge: 23 white keys come before it. */
const MIDDLE_C_LEFT = 23 * WHITE_KEY;

/** happy-dom has no layout: a view of 8 white keys that starts on middle C, and an overview of 520 px, 10 per key. */
function layOut(): { board: HTMLElement; scrollTo: (left: number) => void } {
  const board = screen.getByRole('group', { name: en['piano.keyboard'] });
  Object.defineProperties(board, {
    clientWidth: { configurable: true, value: 8 * WHITE_KEY },
    scrollWidth: { configurable: true, value: 52 * WHITE_KEY },
  });
  vi.spyOn(overview(), 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 520, 44));
  const scrollTo = (left: number) => {
    board.scrollLeft = left;
    fireEvent.scroll(board);
  };
  scrollTo(MIDDLE_C_LEFT);
  return { board, scrollTo };
}

const viewRange = (low: number, high: number) => t('piano.viewRange', { low: spokenNoteName(low), high: spokenNoteName(high) });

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
      scroller.scrollLeft = 300;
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
    expect(overview()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: en['piano.octaveUp'] })).toHaveFocus();
    await user.tab();
    expect(key(MIDDLE_C)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: en['app.settings'] })).toHaveFocus();
    await user.tab({ shift: true });
    expect(key(MIDDLE_C)).toHaveFocus();
  });

  it('exposes a single named keyboard whose keys show no name, on screen only a mark on the reference C', () => {
    const { keys } = renderPiano();
    expect(screen.getAllByRole('group', { name: en['piano.keyboard'] })).toHaveLength(1);
    expect(screen.queryByRole('region', { name: en['piano.keyboard'] })).toBeNull();
    for (const button of keys()) {
      expect(button).toHaveTextContent(/^$/);
      expect(button).toHaveAccessibleName();
      expect(button).not.toHaveAttribute('aria-pressed');
    }
    expect(markedKeys(keys())).toEqual([spokenNoteName(MIDDLE_C)]);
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
    const { user, keys } = renderPiano();
    const up = screen.getByRole('button', { name: en['piano.octaveUp'] });
    const down = screen.getByRole('button', { name: en['piano.octaveDown'] });
    expect(up).toHaveAttribute('aria-keyshortcuts', 'X');
    expect(down).toHaveAttribute('aria-keyshortcuts', 'Z');
    fireEvent.keyDown(window, { key: 'q', code: 'KeyA' });
    const old = engine.startHeldNote.mock.results[0]?.value;
    await user.click(up);
    expect(markedKeys(keys())).toEqual([spokenNoteName(MIDDLE_C + 12)]);
    expect(screen.getByRole('status')).toHaveTextContent(t('piano.base', { note: spokenNoteName(MIDDLE_C + 12) }));
    fireEvent.keyUp(window, { key: 'q', code: 'KeyA', shiftKey: true });
    expect(old?.release).toHaveBeenCalledTimes(1);
    await user.keyboard('[KeyA]');
    expect(engine.startHeldNote).toHaveBeenLastCalledWith(MIDDLE_C + 12, expect.anything());
    fireEvent.keyDown(window, { key: 'w', code: 'KeyZ' });
    expect(markedKeys(keys())).toEqual([spokenNoteName(MIDDLE_C)]);
    for (let i = MIDDLE_C; i <= HIGHEST_BASE_C; i += 12) await user.click(up);
    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(markedKeys(keys())).toEqual([spokenNoteName(HIGHEST_BASE_C)]);
    for (let i = HIGHEST_BASE_C; i >= LOWEST_BASE_C; i -= 12) await user.click(down);
    expect(down).toHaveAttribute('aria-disabled', 'true');
    expect(markedKeys(keys())).toEqual([spokenNoteName(LOWEST_BASE_C)]);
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
    // The highlighted keys keep the mark of the reference C.
    expect(markedKeys(screen.getAllByRole('button'))).toContain(spokenNoteName(MIDDLE_C));
    rerender(piano({ ...replay, onStop: nextStop }));
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(nextStop).not.toHaveBeenCalled();
  });

  it('recomputes only the name of the key pressed', () => {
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
    // Only the badge of the reading card shows a name.
    expect(visibleNames.mock.calls.map(([midi]) => midi)).toEqual([MIDDLE_C]);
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

describe('piano overview', () => {
  const settings = sanitizeSettings({});
  const renderPiano = (preference: 'en' | 'de' = 'en') =>
    render(<I18nProvider preference={preference}><Piano settings={settings} active /></I18nProvider>);

  it('says which keys are in view, and follows the keyboard', () => {
    renderPiano();
    const { scrollTo } = layOut();
    expect(overview()).toHaveAttribute('aria-valuetext', viewRange(MIDDLE_C, MIDDLE_C + 12));
    expect(overview()).toHaveAttribute('aria-valuemin', '0');
    expect(overview()).toHaveAttribute('aria-valuenow', '23');
    expect(overview()).toHaveAttribute('aria-valuemax', '44');
    scrollTo(0);
    expect(overview()).toHaveAttribute('aria-valuetext', viewRange(FIRST_KEY, FIRST_KEY + 12));
    expect(overview()).toHaveAttribute('aria-valuenow', '0');
  });

  it('says them in the language of the app', () => {
    const { rerender } = renderPiano();
    layOut();
    rerender(<I18nProvider preference="de"><Piano settings={settings} active /></I18nProvider>);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', createT('de')('piano.viewRange', {
      low: format.spokenNoteName(MIDDLE_C, 'de'), high: format.spokenNoteName(MIDDLE_C + 12, 'de'),
    }));
  });

  it('moves with the keys of a slider, which neither play nor bring the mark of the computer keyboard', () => {
    renderPiano();
    const { board } = layOut();
    const outside = vi.fn();
    window.addEventListener('keydown', outside);
    try {
      for (const [pressed, whites] of [
        ['ArrowRight', 24], ['ArrowLeft', 23], ['PageUp', 30], ['PageDown', 23], ['Home', 0], ['End', 44],
      ] as const) {
        // `fireEvent` returns false when the page's own scroll is prevented.
        expect(fireEvent.keyDown(overview(), { key: pressed, code: pressed }), pressed).toBe(false);
        expect(board.scrollLeft, pressed).toBe(whites * WHITE_KEY);
      }
      expect(outside).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', outside);
    }
    expect(engine.startHeldNote).not.toHaveBeenCalled();
  });

  it('leaves the shortcuts of the piano working while it has the focus', () => {
    renderPiano();
    const { board } = layOut();
    fireEvent.keyDown(overview(), { key: 'a', code: 'KeyA' });
    expect(engine.startHeldNote).toHaveBeenCalledExactlyOnceWith(MIDDLE_C, expect.anything());
    expect(board.scrollLeft).toBe(MIDDLE_C_LEFT);
  });

  it('a drag of the marked window moves the keys with the finger', () => {
    renderPiano();
    const { board } = layOut();
    // The window covers 330-410 px: ten px are one white key.
    fireEvent.pointerDown(overview(), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 335 });
    expect(board.scrollLeft).toBe(MIDDLE_C_LEFT);
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 325 });
    expect(board.scrollLeft).toBeCloseTo(22 * WHITE_KEY);
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 385 });
    expect(board.scrollLeft).toBeCloseTo(28 * WHITE_KEY);
    // Past the end and back: the window is under the finger again.
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 5_000 });
    expect(board.scrollLeft).toBe(44 * WHITE_KEY);
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 335 });
    expect(board.scrollLeft).toBeCloseTo(MIDDLE_C_LEFT);
    fireEvent.pointerUp(overview(), { pointerId: 1, clientX: 335 });
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 200 });
    expect(board.scrollLeft).toBeCloseTo(MIDDLE_C_LEFT);
  });

  it('a press outside the window centres the view there, and the same finger goes on dragging', () => {
    renderPiano();
    const { board } = layOut();
    fireEvent.pointerDown(overview(), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 200 });
    expect(board.scrollLeft).toBeCloseTo(6 * WHITE_KEY);
    // A second finger does not take the drag over.
    fireEvent.pointerDown(overview(), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 500 });
    fireEvent.pointerMove(overview(), { pointerId: 2, clientX: 550 });
    expect(board.scrollLeft).toBeCloseTo(6 * WHITE_KEY);
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 210 });
    expect(board.scrollLeft).toBeCloseTo(7 * WHITE_KEY);
    fireEvent.pointerCancel(overview(), { pointerId: 1 });
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 400 });
    expect(board.scrollLeft).toBeCloseTo(7 * WHITE_KEY);
  });

  it('only the main mouse button drags', () => {
    renderPiano();
    const { board } = layOut();
    fireEvent.pointerDown(overview(), { pointerId: 1, pointerType: 'mouse', button: 2, clientX: 200 });
    fireEvent.pointerMove(overview(), { pointerId: 1, clientX: 210 });
    expect(board.scrollLeft).toBe(MIDDLE_C_LEFT);
  });

  it('moves the view without a new reference C, tab stop or name on the 88 keys', () => {
    const names = vi.spyOn(format, 'spokenNoteName');
    renderPiano();
    layOut();
    const keys = () => within(screen.getByRole('group', { name: en['piano.keyboard'] })).getAllByRole('button');
    names.mockClear();
    fireEvent.keyDown(overview(), { key: 'PageUp', code: 'PageUp' });
    fireEvent.scroll(screen.getByRole('group', { name: en['piano.keyboard'] }));
    // Only the two ends of the new range are named.
    expect(names).toHaveBeenCalledTimes(2);
    expect(markedKeys(keys())).toEqual([spokenNoteName(MIDDLE_C)]);
    expect(keys().filter((k) => k.tabIndex === 0)).toEqual([screen.getByRole('button', { name: spokenNoteName(MIDDLE_C) })]);
    fireEvent.keyDown(window, { key: 'a', code: 'KeyA' });
    expect(engine.startHeldNote).toHaveBeenCalledExactlyOnceWith(MIDDLE_C, expect.anything());
  });

  it('left with the keyboard, it hands the focus to the first key it shows, and to the last key used while that is in view', async () => {
    renderPiano();
    const user = userEvent.setup();
    const pianoKey = (midi: number) => screen.getByRole('button', { name: spokenNoteName(midi) });
    layOut();
    const intoKeys = async () => {
      await user.tab();
      expect(screen.getByRole('button', { name: en['piano.octaveUp'] })).toHaveFocus();
      await user.tab();
    };
    act(() => overview().focus());
    fireEvent.keyDown(overview(), { key: 'ArrowLeft', code: 'ArrowLeft' });
    await intoKeys();
    expect(pianoKey(MIDDLE_C)).toHaveFocus();
    act(() => overview().focus());
    fireEvent.keyDown(overview(), { key: 'End', code: 'End' });
    await intoKeys();
    // Seven more white keys fit after the first one: C7 to C8.
    expect(pianoKey(LAST_KEY - 12)).toHaveFocus();
    // The reference C is where it was.
    await user.keyboard('[KeyA]');
    expect(engine.startHeldNote).toHaveBeenCalledExactlyOnceWith(MIDDLE_C, expect.anything());
  });
});
