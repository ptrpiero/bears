/** Free 88-key keyboard with physical shortcuts, octave navigation and a timed, live readout. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { startHeldNote, unlockAudio, type HeldNote } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import { pianoIntervalName } from '../../../core/i18n/labels';
import {
  computerKeyOffset, FIRST_KEY, HIGHEST_BASE_C, intervalBetween, LOWEST_BASE_C, MIDDLE_C, PIANO_KEYS, PIANO_WIDTH_REM,
  orderedPair, readKey, readoutRemaining, shiftBaseC, type KeyReading, type PianoReading,
} from '../../../core/music/logic/piano';
import type { Settings } from '../../../core/settings/logic/settings';
import { ArrowLeftIcon, ArrowRightIcon } from '../../../core/ui/components/icons';
import PianoKey from './PianoKey';

export interface PianoReplay {
  label: string;
  shortLabel?: string;
  icon: ReactNode;
  /** For a key pair, resolves to the time until its sound ends, in ms from scheduling. */
  onReplay: () => void | Promise<number | undefined>;
  onStop: () => void;
  keys?: readonly [start: number, end: number];
}

interface PianoProps {
  settings: Settings;
  active: boolean;
  replay?: PianoReplay | null;
}

const OCTAVE_BUTTON = 'grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-accent-text aria-disabled:opacity-50';
const CHIP = 'inline-flex min-h-11 max-w-20 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2 text-sm font-semibold hover:border-accent [&_svg]:size-3.5 [&_svg]:shrink-0';

function keyCenter(midi: number): number {
  return PIANO_KEYS[midi - FIRST_KEY]?.center ?? 0;
}

function scrollToKey(board: HTMLDivElement | null, center: number, anchor: number, animate = true): void {
  if (!board) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  board.scrollTo({
    left: center * board.scrollWidth - anchor * board.clientWidth,
    behavior: animate && !reducedMotion ? 'smooth' : 'instant',
  });
}

function acceptsShortcut(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return !(event.target instanceof Element && event.target.closest('input, textarea, select, dialog, [contenteditable]:not([contenteditable="false"])'));
}

export default function Piano({ settings, active, replay }: PianoProps) {
  const { t, noteName, spokenNoteName } = useI18n();
  const boardRef = useRef<HTMLDivElement>(null);
  const [baseC, setBaseC] = useState(MIDDLE_C);
  const [announceBase, setAnnounceBase] = useState(false);
  const [focusKey, setFocusKey] = useState(MIDDLE_C);
  const keyRefs = useRef(new Map<number, HTMLButtonElement>());
  const [pressed, setPressed] = useState<ReadonlySet<number>>(new Set());
  const [shown, setShown] = useState<PianoReading | null>(null);
  const [marked, setMarked] = useState<PianoReplay['keys']>();
  const previous = useRef<KeyReading | null>(null);
  const readoutTimer = useRef<number | undefined>(undefined);
  const playingReplay = useRef<{ stop: () => void } | null>(null);
  const held = useRef(new Map<number, HeldNote>());
  const computerNotes = useRef(new Map<string, number>());
  const options = useRef({ volume: settings.volume, timbre: settings.timbre });

  useLayoutEffect(() => {
    options.current = { volume: settings.volume, timbre: settings.timbre };
  }, [settings.volume, settings.timbre]);

  const stopReplay = useCallback(() => {
    const run = playingReplay.current;
    playingReplay.current = null;
    run?.stop();
  }, []);

  const clearReadout = useCallback(() => {
    window.clearTimeout(readoutTimer.current);
    previous.current = null;
    setAnnounceBase(false);
    setShown(null);
    setMarked(undefined);
  }, []);

  const expireReadout = useCallback((endedAt: number) => {
    window.clearTimeout(readoutTimer.current);
    readoutTimer.current = window.setTimeout(() => {
      playingReplay.current = null;
      clearReadout();
    }, readoutRemaining(endedAt, performance.now()));
  }, [clearReadout]);

  const press = useCallback((midi: number) => {
    if (held.current.has(midi)) return;
    stopReplay();
    void unlockAudio();
    const note = startHeldNote(midi, options.current);
    if (!note) return;
    window.clearTimeout(readoutTimer.current);
    held.current.set(midi, note);
    const reading = readKey(midi, [...held.current.keys()], previous.current, performance.now());
    previous.current = reading;
    setPressed(new Set(held.current.keys()));
    setAnnounceBase(false);
    setShown(reading.notes);
    setMarked(undefined);
  }, [stopReplay]);

  const release = useCallback((midi: number) => {
    const note = held.current.get(midi);
    if (!note) return;
    held.current.delete(midi);
    note.release();
    setPressed(new Set(held.current.keys()));
    if (held.current.size === 0) expireReadout(performance.now());
  }, [expireReadout]);

  const releaseAll = useCallback(() => {
    computerNotes.current.clear();
    for (const midi of held.current.keys()) release(midi);
  }, [release]);

  const leave = useCallback(() => {
    stopReplay();
    releaseAll();
    clearReadout();
  }, [stopReplay, releaseAll, clearReadout]);

  // The descriptor that started the sound owns the stop, even if App has since built a new one.
  useLayoutEffect(() => {
    if (active) return leave;
  }, [active, leave]);

  useEffect(() => {
    function onVisibility(): void {
      if (document.visibilityState === 'hidden') leave();
    }
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      leave();
    };
  }, [leave, releaseAll]);

  // Centre middle C at the first measurement, even if the pager was hidden when it mounted.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    if (board.clientWidth > 0) {
      scrollToKey(board, keyCenter(MIDDLE_C), 0.5, false);
      return;
    }
    const observer = new ResizeObserver(() => {
      if (board.clientWidth > 0) {
        scrollToKey(board, keyCenter(MIDDLE_C), 0.5, false);
        observer.disconnect();
      }
    });
    observer.observe(board);
    return () => observer.disconnect();
  }, []);

  const register = useCallback((midi: number, element: HTMLButtonElement | null) => {
    if (element) keyRefs.current.set(midi, element);
    else keyRefs.current.delete(midi);
  }, []);

  const navigate = useCallback((midi: number) => {
    setFocusKey(midi);
    keyRefs.current.get(midi)?.focus();
  }, []);

  const moveOctave = useCallback((direction: -1 | 1) => {
    const next = shiftBaseC(baseC, direction);
    if (next === baseC) return;
    setBaseC(next);
    setAnnounceBase(true);
    setFocusKey(next);
    const board = boardRef.current;
    if (board?.contains(document.activeElement)) keyRefs.current.get(next)?.focus({ preventScroll: true });
    scrollToKey(board, keyCenter(next), 0.25);
  }, [baseC]);

  // Keys work from the same commit that makes the page active. Release by the pitch captured on
  // keydown so an octave change or a modifier added while a key is held cannot leave it sounding.
  useLayoutEffect(() => {
    if (!active) return;
    const onDown = (event: KeyboardEvent) => {
      if (event.repeat || !acceptsShortcut(event)) return;
      if (event.code === 'KeyZ' || event.code === 'KeyX') {
        event.preventDefault();
        moveOctave(event.code === 'KeyZ' ? -1 : 1);
        return;
      }
      const offset = computerKeyOffset(event.code);
      if (offset === undefined) return;
      event.preventDefault();
      const midi = baseC + offset;
      computerNotes.current.set(event.code, midi);
      press(midi);
    };
    const onUp = (event: KeyboardEvent) => {
      const midi = computerNotes.current.get(event.code);
      if (midi === undefined) return;
      computerNotes.current.delete(event.code);
      release(midi);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [active, baseC, moveOctave, press, release]);

  function playReplay(): void {
    if (!replay || !active) return;
    leave();
    const run = { stop: replay.onStop };
    playingReplay.current = run;
    if (replay.keys) {
      const [start, end] = replay.keys;
      setShown(orderedPair(start, end));
      setMarked(replay.keys);
      scrollToKey(boardRef.current, (keyCenter(start) + keyCenter(end)) / 2, 0.5);
    }
    void replay.onReplay()?.then(
      duration => {
        if (playingReplay.current !== run) return;
        if (duration === undefined) {
          playingReplay.current = null;
          clearReadout();
        } else {
          expireReadout(performance.now() + duration);
        }
      },
      () => {
        if (playingReplay.current !== run) return;
        playingReplay.current = null;
        clearReadout();
      },
    );
  }

  const interval = shown?.length === 2 ? intervalBetween(...shown) : null;
  const intervalLabel = interval ? pianoIntervalName(t, interval) : null;
  const reading = shown?.length === 2 && intervalLabel
    ? t('piano.reading', { low: spokenNoteName(shown[0]), high: spokenNoteName(shown[1]), interval: intervalLabel })
    : shown ? spokenNoteName(shown[0]) : '';
  const announcement = announceBase ? t('piano.base', { note: spokenNoteName(baseC) }) : reading;

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-3 py-6 short-landscape:max-w-none short-landscape:gap-1 short-landscape:py-1 short-portrait:justify-center-safe short-portrait:py-3">
      <div className="flex min-h-12 items-center gap-1 px-1">
        <div role={active ? "status" : undefined} aria-live={active ? "polite" : undefined} aria-atomic={active ? true : undefined}
          className="min-w-0 flex-1 tabular-nums">
          {shown && (
            <div aria-hidden="true" className="flex flex-col">
              <span className="truncate font-display text-xl font-bold">{shown.map(noteName).join(t('piano.rangeSep'))}</span>
              {intervalLabel && <span className="truncate text-sm font-semibold text-accent-text">{intervalLabel}</span>}
            </div>
          )}
          {active && <span className="sr-only">{announcement}</span>}
        </div>
        {replay && (
          <button type="button" onClick={playReplay} aria-label={t('piano.replayLast', { name: replay.label })} className={CHIP}>
            {replay.icon}
            <span className="truncate">{replay.shortLabel ?? replay.label}</span>
          </button>
        )}
        <button
          type="button" className={OCTAVE_BUTTON} aria-label={t('piano.octaveDown')} aria-keyshortcuts="Z"
          aria-disabled={baseC === LOWEST_BASE_C} onClick={() => moveOctave(-1)}
        >
          <ArrowLeftIcon />
        </button>
        <button
          type="button" className={OCTAVE_BUTTON} aria-label={t('piano.octaveUp')} aria-keyshortcuts="X"
          aria-disabled={baseC === HIGHEST_BASE_C} onClick={() => moveOctave(1)}
        >
          <ArrowRightIcon />
        </button>
      </div>
      <div
        ref={boardRef}
        role="group"
        aria-label={t('piano.keyboard')}
        className="h-[clamp(14rem,55dvh,28rem)] shrink-0 short-portrait:h-[clamp(11rem,45dvh,28rem)] short-landscape:h-[max(9rem,calc(100dvh-12.75rem))] w-full select-none overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-b-2xl rounded-t-lg border border-line [-webkit-touch-callout:none]"
      >
        <div className="relative h-full bg-line" style={{ width: `${PIANO_WIDTH_REM}rem` }}>
          {PIANO_KEYS.map(note => (
            <PianoKey
              key={note.midi}
              note={note}
              focused={note.midi === focusKey}
              held={pressed.has(note.midi)}
              reference={note.midi === baseC && !marked}
              mark={marked?.[1] === note.midi ? 'end' : marked?.[0] === note.midi ? 'start' : undefined}
              onPress={press}
              onRelease={release}
              onFocus={setFocusKey}
              onNavigate={navigate}
              register={register}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
