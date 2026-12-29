/** Free 88-key keyboard with physical shortcuts, octave navigation and a timed, live readout. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { startHeldNote, unlockAudio, type HeldNote } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import { pianoIntervalName, semitoneLabel } from '../../../core/i18n/labels';
import {
  computerKeyOffset, FIRST_KEY, HIGHEST_BASE_C, intervalBetween, LOWEST_BASE_C, MIDDLE_C, PIANO_KEYS, PIANO_WIDTH_REM,
  orderedPair, readKey, readoutRemaining, shiftBaseC, type KeyReading, type PianoReading,
} from '../../../core/music/logic/piano';
import type { Settings } from '../../../core/settings/logic/settings';
import { ArrowLeftIcon, ArrowRightIcon, ReplayIcon } from '../../../core/ui/components/viewIcons';
import { cardClass, chipClass } from '../../../core/ui/components/styles';
import { useKeySlide } from '../app/useKeySlide';
import { keysInView, WHITE_KEYS } from '../logic/view';
import KeysInView from './KeysInView';
import PianoKey from './PianoKey';

export interface PianoReplay {
  /** What it plays: said to screen readers; the chip shows only "Last question". */
  label: string;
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

const OCTAVE_BUTTON = 'grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg text-accent-text transition-colors hover:bg-surface-2 aria-disabled:opacity-50';
const BADGE = 'inline-flex h-13.5 min-w-13.5 items-center justify-center rounded-button bg-accent px-1.5 text-[1.375rem] font-extrabold text-accent-ink short-portrait:h-11 short-landscape:h-9 short-landscape:min-w-11 short-landscape:rounded-chip short-landscape:text-base';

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

/**
 * Where a C goes in the view, as a fraction of its width: at the left edge when less than two octaves fit (a phone), so
 * that its whole octave shows; else at `wide`.
 */
function cAnchor(board: HTMLDivElement | null, wide: number): number {
  if (!board) return wide;
  const key = board.scrollWidth / WHITE_KEYS.length;
  return board.clientWidth < 14 * key ? key / 2 / board.clientWidth : wide;
}

function acceptsShortcut(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return !(event.target instanceof Element && event.target.closest('input, textarea, select, dialog, [contenteditable]:not([contenteditable="false"])'));
}

export default function Piano({ settings, active, replay }: PianoProps) {
  const { t, noteName, spokenNoteName } = useI18n();
  const boardRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [baseC, setBaseC] = useState(MIDDLE_C);
  /** A computer keyboard is there, also on a phone or tablet: its first key shows the mark of the reference C. */
  const [keyboardUsed, setKeyboardUsed] = useState(false);
  const [announceBase, setAnnounceBase] = useState(false);
  const [focusKey, setFocusKey] = useState(MIDDLE_C);
  const keyRefs = useRef(new Map<number, HTMLButtonElement>());
  const [pressed, setPressed] = useState<ReadonlySet<number>>(new Set());
  const [shown, setShown] = useState<PianoReading | null>(null);
  const [marked, setMarked] = useState<PianoReplay['keys']>();
  const previous = useRef<KeyReading | null>(null);
  const readoutTimer = useRef<number | undefined>(undefined);
  const playingReplay = useRef<{ stop: () => void } | null>(null);
  /** The notes sounding, each with what holds it down: fingers, computer keys, the focused button. */
  const held = useRef(new Map<number, { note: HeldNote; by: Set<string> }>());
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

  const press = useCallback((midi: number, by: string) => {
    const already = held.current.get(midi);
    if (already) {
      already.by.add(by);
      return;
    }
    stopReplay();
    void unlockAudio();
    const note = startHeldNote(midi, options.current);
    if (!note) return;
    window.clearTimeout(readoutTimer.current);
    held.current.set(midi, { note, by: new Set([by]) });
    const reading = readKey(midi, [...held.current.keys()], previous.current, performance.now());
    previous.current = reading;
    setPressed(new Set(held.current.keys()));
    setAnnounceBase(false);
    setShown(reading.notes);
    setMarked(undefined);
  }, [stopReplay]);

  /** Without `by`, whatever holds it. */
  const release = useCallback((midi: number, by?: string) => {
    const key = held.current.get(midi);
    if (!key) return;
    if (by !== undefined && (!key.by.delete(by) || key.by.size > 0)) return;
    held.current.delete(midi);
    key.note.release();
    setPressed(new Set(held.current.keys()));
    if (held.current.size === 0) expireReadout(performance.now());
  }, [expireReadout]);

  /** Moves the tab stop, and the focus if a key has it, without scrolling. */
  const moveTabStop = useCallback((midi: number) => {
    setFocusKey(midi);
    if (boardRef.current?.contains(document.activeElement)) keyRefs.current.get(midi)?.focus({ preventScroll: true });
  }, []);

  const { sliding, forgetFingers, handlers } = useKeySlide({
    boardRef, onEnter: press, onLeave: release, onDown: setFocusKey, onSlid: moveTabStop,
  });

  const releaseAll = useCallback(() => {
    computerNotes.current.clear();
    forgetFingers();
    for (const midi of held.current.keys()) release(midi);
  }, [forgetFingers, release]);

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

  // Bring middle C into view at the first measurement, even if the pager was hidden when it mounted.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    if (board.clientWidth > 0) {
      scrollToKey(board, keyCenter(MIDDLE_C), cAnchor(board, 0.5), false);
      return;
    }
    const observer = new ResizeObserver(() => {
      if (board.clientWidth > 0) {
        scrollToKey(board, keyCenter(MIDDLE_C), cAnchor(board, 0.5), false);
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

  /** Tab goes from the overview to the keys it shows: the last key used while it is in view, else the first one there. */
  const keepTabStopInView = useCallback(() => {
    const view = boardRef.current && keysInView(boardRef.current);
    if (view) setFocusKey((midi) => (midi >= view.low && midi <= view.high ? midi : view.low));
  }, []);

  const moveOctave = useCallback((direction: -1 | 1) => {
    const next = shiftBaseC(baseC, direction);
    if (next === baseC) return;
    setBaseC(next);
    setAnnounceBase(true);
    moveTabStop(next);
    const board = boardRef.current;
    scrollToKey(board, keyCenter(next), cAnchor(board, 0.25));
  }, [baseC, moveTabStop]);

  // Keys work from the same commit that makes the page active. Release by the pitch captured on
  // keydown so an octave change or a modifier added while a key is held cannot leave it sounding.
  useLayoutEffect(() => {
    if (!active) return;
    const onDown = (event: KeyboardEvent) => {
      if (event.repeat || !acceptsShortcut(event)) return;
      setKeyboardUsed(true);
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
      press(midi, event.code);
    };
    const onUp = (event: KeyboardEvent) => {
      const midi = computerNotes.current.get(event.code);
      if (midi === undefined) return;
      computerNotes.current.delete(event.code);
      release(midi, event.code);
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

  // The card grows for a longer reading but shrinks only once it expires: the keys must not move under a finger that slides.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (card) card.style.minHeight = shown ? `${card.getBoundingClientRect().height}px` : '';
  }, [shown]);

  // The height of one orientation means nothing in the other.
  useEffect(() => {
    const forget = () => cardRef.current?.style.removeProperty('min-height');
    window.addEventListener('resize', forget);
    return () => window.removeEventListener('resize', forget);
  }, []);

  const interval = shown?.length === 2 ? intervalBetween(...shown) : null;
  const intervalLabel = interval ? pianoIntervalName(t, interval) : null;
  const semitones = shown?.length === 2 ? semitoneLabel(t, Math.abs(shown[1] - shown[0])) : null;
  const reading = shown?.length === 2 && intervalLabel
    ? t('piano.reading', { low: spokenNoteName(shown[0]), high: spokenNoteName(shown[1]), interval: `${intervalLabel}, ${semitones}` })
    : shown ? spokenNoteName(shown[0]) : '';
  // A slide is said once, when the finger rests or leaves: not key by key.
  const announcement = announceBase ? t('piano.base', { note: spokenNoteName(baseC) }) : sliding ? '' : reading;

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3.5 py-2 short-portrait:gap-2.5 short-landscape:max-w-none short-landscape:gap-1.5 short-landscape:py-1 lg:justify-center">
      <div className="flex flex-col gap-3.5 short-portrait:gap-2.5 short-landscape:flex-row short-landscape:items-center short-landscape:gap-3">
        <div ref={cardRef} className={`${cardClass} flex min-h-22 min-w-0 items-center px-4 py-2.5 short-portrait:min-h-17.5 short-portrait:px-3 short-portrait:py-1.5 short-landscape:min-h-12 short-landscape:max-md:min-h-16.5 short-landscape:flex-1 short-landscape:rounded-button short-landscape:px-2.5 short-landscape:py-1`}>
          {!shown && <p className="text-sm text-muted">{t('piano.empty')}</p>}
          <div role={active ? 'status' : undefined} aria-live={active ? 'polite' : undefined} aria-atomic={active ? true : undefined} className="min-w-0">
            {shown && (
              <div aria-hidden="true" className="flex items-center gap-3">
                <span className="flex shrink-0 gap-2">
                  {shown.map((midi) => <span key={midi} className={BADGE}>{noteName(midi)}</span>)}
                </span>
                {intervalLabel && (
                  <span className="min-w-0 leading-tight">
                    <span className="block text-xl leading-tight font-extrabold short-portrait:text-base short-portrait:leading-tight short-landscape:text-base short-landscape:leading-tight">{intervalLabel}</span>
                    <span className="block text-xs text-muted">{semitones}</span>
                  </span>
                )}
              </div>
            )}
            {active && <span className="sr-only">{announcement}</span>}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 short-landscape:contents">
          {replay && (
            <button type="button" onClick={playReplay} aria-label={t('piano.replayLast', { name: replay.label })} className={`${chipClass} shrink-0`}>
              <ReplayIcon /> {/* The query in px leaves out a wide screen with large text, where the ones in rem match too. */}
              <span className="short-landscape:max-md:[@media(max-width:1023px)]:hidden">{t('piano.lastQuestion')}</span>
            </button>
          )}
          <span className="ml-auto text-right text-xs text-muted short-landscape:hidden">{t('piano.more')}</span>
        </div>
        <div className="flex items-center gap-2.5 short-landscape:w-60 short-landscape:shrink-0 short-landscape:max-md:w-52">
          <button
            type="button" className={OCTAVE_BUTTON} aria-label={t('piano.octaveDown')} aria-keyshortcuts="Z"
            aria-disabled={baseC === LOWEST_BASE_C} onClick={() => moveOctave(-1)}
          >
            <ArrowLeftIcon />
          </button>
          <KeysInView boardRef={boardRef} onLeave={keepTabStopInView} />
          <button
            type="button" className={OCTAVE_BUTTON} aria-label={t('piano.octaveUp')} aria-keyshortcuts="X"
            aria-disabled={baseC === HIGHEST_BASE_C} onClick={() => moveOctave(1)}
          >
            <ArrowRightIcon />
          </button>
        </div>
      </div>
      <div
        ref={boardRef}
        role="group"
        aria-label={t('piano.keyboard')}
        // A finger plays the keys, it never scrolls them; a wheel or a trackpad does.
        className="touch-none min-h-44 max-h-112 w-full flex-1 select-none overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-3xl border border-line shadow-card short-landscape:min-h-30 short-landscape:max-h-none short-landscape:rounded-button lg:min-h-80 [-webkit-touch-callout:none]"
      >
        <div {...handlers} className="relative h-full bg-line" style={{ width: `${PIANO_WIDTH_REM}rem` }}>
          {PIANO_KEYS.map(note => (
            <PianoKey
              key={note.midi}
              note={note}
              focused={note.midi === focusKey}
              held={pressed.has(note.midi)}
              reference={note.midi !== baseC ? undefined : keyboardUsed ? 'always' : 'pointer'}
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
