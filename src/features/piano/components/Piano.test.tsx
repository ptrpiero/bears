import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n';
import { createT } from '../../../core/i18n/translations';
import { FIRST_KEY, HIGHEST_BASE_C, intervalBetween, LAST_KEY, LOWEST_BASE_C, MIDDLE_C, PIANO_KEYS } from '../../../core/music/logic/piano';
import { MAX_KEY_VOICES } from '../../../core/audio/envelope';
import * as format from '../../../core/i18n/format';
import { pianoIntervalName, semitoneLabel } from '../../../core/i18n/labels';
import { answerButton, homePage, renderApp } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { question, questions } from '../../../test/questions';
import { seedSettings } from '../../../test/seed';
import { sanitizeSettings } from '../../../core/settings/logic/settings';
import { CLICK_AFTER_TAP_MS, SLIDE_SETTLE_MS } from '../app/useKeySlide';
import Piano, { type PianoReplay } from './Piano';

const keyboard = () => within(within(homePage(en['pager.piano'])).getByRole('group', { name: en['piano.keyboard'] }));
const key = (midi: number) => keyboard().getByRole('button', { name: spokenNoteName(midi) });

const KEYS_WIDTH = 52 * 44;
const KEYS_HEIGHT = 100;
const KEYS_TOP = 50;

/** happy-dom has no layout: all the keys in view, 44 px each white one, below the top of the screen. */
function layOutKeys(): HTMLElement {
  const board = screen.getByRole('group', { name: en['piano.keyboard'], hidden: true });
  const keys = within(board).getAllByRole('button', { hidden: true })[0]!.parentElement!;
  for (const element of [board, keys]) {
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, KEYS_TOP, KEYS_WIDTH, KEYS_HEIGHT));
  }
  return board;
}

/** The middle of the part of a key that shows. */
function pointOn(midi: number): { clientX: number; clientY: number } {
  const { center, black } = PIANO_KEYS[midi - FIRST_KEY]!;
  return { clientX: center * KEYS_WIDTH, clientY: KEYS_TOP + (black ? 20 : 80) };
}
/** Above the keyboard. */
const OFF = { clientX: 1_000, clientY: KEYS_TOP - 10 };

/** A finger, or a mouse. As in a browser, every event of a touch goes to the key where it began. */
function finger(pointerId = 1, pointerType: 'touch' | 'mouse' = 'touch') {
  const board = layOutKeys();
  let target: HTMLElement;
  const at = (where: number | { clientX: number; clientY: number }) =>
    ({ pointerId, pointerType, button: 0, ...(typeof where === 'number' ? pointOn(where) : where) });
  const touch = {
    down(midi: number, init = {}) {
      target = within(board).getAllByRole('button', { hidden: true })[midi - FIRST_KEY]!;
      fireEvent.pointerDown(target, { ...at(midi), ...init });
      return touch;
    },
    move(...path: (number | { clientX: number; clientY: number })[]) {
      for (const where of path) fireEvent.pointerMove(target, at(where));
      return touch;
    },
    up: () => fireEvent.pointerUp(target, at(OFF)),
    cancel: () => fireEvent.pointerCancel(target, at(OFF)),
    loseCapture: () => fireEvent.lostPointerCapture(target.parentElement!, at(OFF)),
  };
  return touch;
}

/** Holds two keys at once, as two fingers would. */
function pressTogether(a: number, b: number): void {
  finger(1).down(a);
  finger(2).down(b);
}

/** The keys played so far, in order. */
const played = () => engine.startHeldNote.mock.calls.map(([midi]) => midi);
/** Those that have not been released. */
const sounding = () => played().filter((_, i) => !vi.mocked(engine.startHeldNote.mock.results[i]!.value!.release).mock.calls.length);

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
    finger().down(60);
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
    const low = finger(1).down(60);
    finger(2).down(64);
    const [first, second] = engine.startHeldNote.mock.results.map((r) => r.value as ReturnType<typeof engine.startHeldNote>);
    low.up();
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
    finger().down(67).up();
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
    renderPiano();
    const tap = (midi: number) => finger().down(midi).up();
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
    renderPiano();
    const touch = finger();
    names.mockClear();
    visibleNames.mockClear();
    touch.down(MIDDLE_C);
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

describe('sliding over the keys', () => {
  const settings = sanitizeSettings({});
  const piano = (active = true) => <I18nProvider preference="en"><Piano settings={settings} active={active} /></I18nProvider>;
  const pianoKey = (midi: number) => screen.getByRole('button', { name: spokenNoteName(midi) });
  const [C, CS, D, DS, E, F, G] = [60, 61, 62, 63, 64, 65, 67];

  it('plays each key it enters and releases the one it leaves, black keys too', () => {
    render(piano());
    const touch = finger().down(C);
    for (const next of [D, CS, DS, E, D]) {
      touch.move(next);
      expect(played().at(-1)).toBe(next);
      expect(sounding()).toEqual([next]);
      expect(pianoKey(next)).toHaveClass('bg-accent');
    }
    touch.up();
    expect(sounding()).toEqual([]);
    expect(pianoKey(D)).toHaveClass('bg-white');
  });

  it('does not play a key again while the finger stays on it', () => {
    render(piano());
    const { clientX, clientY } = pointOn(C);
    finger().down(C).move({ clientX: clientX + 3, clientY }, { clientX: clientX - 5, clientY: clientY + 8 });
    expect(played()).toEqual([C]);
    expect(sounding()).toEqual([C]);
  });

  it('plays the keys a quick slide passes between two events', () => {
    render(piano());
    finger().down(C).move(G);
    expect(played()).toEqual([C, D, E, F, G]);
    expect(sounding()).toEqual([G]);
  });

  it('plays only the last keys of a jump, not a cluster of all of them', () => {
    render(piano());
    finger().down(C).move(C + 36);
    expect(played()).toHaveLength(1 + MAX_KEY_VOICES);
    expect(sounding()).toEqual([C + 36]);
  });

  it('keeps several fingers apart', () => {
    render(piano());
    const low = finger(1).down(C);
    const high = finger(2).down(G);
    low.move(D);
    expect(sounding()).toEqual([G, D]);
    high.move(F);
    expect(sounding()).toEqual([D, F]);
    low.up();
    expect(sounding()).toEqual([F]);
  });

  it('holds a key shared by two fingers, or with the computer keyboard, until all have left', () => {
    render(piano());
    const first = finger(1).down(D);
    const second = finger(2).down(E).move(D);
    fireEvent.keyDown(window, { key: 's', code: 'KeyS' });
    expect(played()).toEqual([D, E]);
    first.move(C);
    expect(sounding()).toEqual([D, C]);
    second.up();
    expect(sounding()).toEqual([D, C]);
    fireEvent.keyUp(window, { key: 's', code: 'KeyS' });
    expect(sounding()).toEqual([C]);
  });

  it('falls silent off the keyboard and plays again when it comes back', () => {
    render(piano());
    const touch = finger().down(C).move(OFF);
    expect(sounding()).toEqual([]);
    touch.move(E);
    expect(sounding()).toEqual([E]);
    touch.up();
    expect(sounding()).toEqual([]);
  });

  it.each(['cancel', 'loseCapture'] as const)('lets go of the key of that finger only: %s', (end) => {
    render(piano());
    const touch = finger(1).down(C);
    finger(2).down(G);
    touch.move(D);
    touch[end]();
    expect(sounding()).toEqual([G]);
    touch.move(E);
    expect(sounding()).toEqual([G]);
  });

  it('lets go of everything with the window or the page, until a new touch', () => {
    const { rerender } = render(piano());
    const touch = finger(1).down(C);
    finger(2).down(G);
    fireEvent.blur(window);
    expect(sounding()).toEqual([]);
    touch.move(D);
    expect(sounding()).toEqual([]);

    const again = finger(1).down(C).move(D);
    rerender(piano(false));
    expect(sounding()).toEqual([]);
    again.move(E);
    expect(sounding()).toEqual([]);
  });

  it('works with the main button of a mouse, and only that', () => {
    render(piano());
    const mouse = finger(1, 'mouse').down(C, { button: 2 }).move(D);
    expect(played()).toEqual([]);
    mouse.down(C).move(D);
    expect(sounding()).toEqual([D]);
    mouse.up();
    mouse.move(E);
    expect(played()).toEqual([C, D]);
  });

  /** What a browser sends for a tap that a program makes: the pointer is not a real one, so it cannot be captured. */
  function synthesizedTap(midi: number, where: { clientX: number; clientY: number }): void {
    const target = pianoKey(midi);
    vi.spyOn(target.parentElement!, 'setPointerCapture').mockImplementation(() => {
      throw new DOMException('No active pointer with the given id is found.', 'NotFoundError');
    });
    fireEvent.pointerDown(target, { pointerId: 9, pointerType: 'mouse', button: 0, ...where });
    fireEvent.pointerUp(target, { pointerId: 9, pointerType: 'mouse', button: 0, ...where });
    fireEvent.click(target, { detail: 1, ...where });
  }

  it.each([
    ['in the middle of the key', pointOn(D)],
    ['without coordinates', { clientX: 0, clientY: 0 }],
  ])('plays once, and lets go, for a click made by a program %s', (_, where) => {
    render(piano());
    layOutKeys();
    synthesizedTap(D, where);
    expect(played()).toEqual([D]);
    expect(sounding()).toEqual([]);
  });

  it('plays for a click that no pointer came with, whatever its detail', () => {
    render(piano());
    fireEvent.click(pianoKey(D), { detail: 1 });
    expect(played()).toEqual([D]);
    expect(sounding()).toEqual([]);
  });

  it('plays a real tap once, though a click follows it, and a later click again', () => {
    render(piano());
    finger().down(D).up();
    fireEvent.click(pianoKey(D), { detail: 1 });
    expect(played()).toEqual([D]);
    const later = createEvent.click(pianoKey(D), { detail: 1 });
    Object.defineProperty(later, 'timeStamp', { value: later.timeStamp + CLICK_AFTER_TAP_MS + 1 });
    fireEvent(pianoKey(D), later);
    expect(played()).toEqual([D, D]);
  });

  it('reads like separate taps: pairs of notes, a third one starts again', () => {
    render(piano());
    const touch = finger().down(C).move(D);
    expect(badges(C, D)).toHaveLength(2);
    expect(screen.getByText(readout(C, D))).toBeInTheDocument();
    touch.move(E);
    expect(badges(E)).toHaveLength(1);
    expect(screen.queryByText(format.noteName(D, 'en'))).toBeNull();
  });

  it('says one thing at the end of a slide, not every key of it', () => {
    vi.useFakeTimers();
    try {
      render(piano());
      const status = () => screen.getByRole('status').querySelector('.sr-only')!.textContent;
      const phrase = (low: number, high: number) => t('piano.reading', {
        low: spokenNoteName(low), high: spokenNoteName(high), interval: `${readout(low, high)}, ${semitoneLabel(t, high - low)}`,
      });
      const touch = finger().down(C);
      expect(status()).toBe(spokenNoteName(C));
      for (const midi of [D, E, F]) {
        touch.move(midi);
        expect(status()).toBe('');
      }
      act(() => { touch.up(); });
      expect(status()).toBe(phrase(E, F));

      // A finger that rests on a key counts as the end too.
      finger().down(C).move(D);
      expect(status()).toBe('');
      act(() => vi.advanceTimersByTime(SLIDE_SETTLE_MS));
      expect(status()).toBe(phrase(C, D));
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves the other keys alone', () => {
    const names = vi.spyOn(format, 'spokenNoteName');
    render(piano());
    const touch = finger().down(C);
    names.mockClear();
    touch.move(D, E);
    touch.up();
    expect(new Set(names.mock.calls.map(([midi]) => midi))).toEqual(new Set([C, D, E]));
  });

  it('makes the last key the tab stop, and takes the focus along without scrolling', () => {
    render(piano());
    act(() => pianoKey(C).focus());
    const focus = vi.spyOn(pianoKey(E), 'focus');
    const touch = finger().down(C).move(D, E);
    expect(pianoKey(C)).toHaveFocus();
    touch.up();
    expect(pianoKey(E)).toHaveFocus();
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(within(layOutKeys()).getAllByRole('button').filter((k) => k.tabIndex === 0)).toEqual([pianoKey(E)]);
  });

  it('leaves the focus elsewhere where it is', () => {
    render(piano());
    act(() => overview().focus());
    finger().down(C).move(D).up();
    expect(overview()).toHaveFocus();
    expect(pianoKey(D).tabIndex).toBe(0);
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
