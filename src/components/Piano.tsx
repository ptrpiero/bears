import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playOptions } from '../app/usePlayback';
import { playInterval, startHeldNote, unlockAudio, type HeldNote } from '../audio/engine';
import { useI18n } from '../i18n';
import { intervalName, intervalShort } from '../i18n/labels';
import { buildLayout, COMPUTER_KEYS, FIRST_KEY, intervalBetween, LAST_KEY, MIDDLE_C, navigateKey } from '../logic/piano';
import type { Question } from '../logic/question';
import type { Settings } from '../logic/settings';
import { PlayIcon } from './icons';
import { ModeIcon } from './ModeIcon';

interface PianoProps {
  settings: Settings;
  /** False when the page is out of view: notes stop and the computer keyboard is ignored. */
  active: boolean;
  /** Last question of the latest exercise, to replay and explore on the keyboard. */
  lastQuestion: Question | null;
  /**
   * A chip that replays the last question of another kind of exercise, labelled `label` (App passes it instead of
   * `lastQuestion`, so there is one chip: that of the most recent exercise). `onStop` is called when the page leaves
   * the view or unmounts, so a replay never sounds on another page.
   */
  replay?: { label: string; onReplay: () => void; onStop: () => void } | null;
}

/** The look of the replay chip. */
const CHIP = 'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent';

/** Width of a white key (rem): the whole keyboard scrolls horizontally. */
const WHITE_REM = 2.75;
const LAYOUT = buildLayout();
const WHITE_COUNT = LAYOUT.whites.length;
/** Black key width, in % of the keyboard. */
const BLACK_WIDTH = (0.6 / WHITE_COUNT) * 100;

/**
 * Every key in pitch order, which is also the DOM order (screen readers read A0, A♯0, B0…), with its
 * horizontal position in % of the keyboard: the layout stays that of a real keyboard.
 */
const KEYS = [
  ...LAYOUT.whites.map((k, i) => ({ midi: k.midi, black: false, middleC: k.isMiddleC, left: (i / WHITE_COUNT) * 100 })),
  ...LAYOUT.blacks.map((k) => ({ midi: k.midi, black: true, middleC: false, left: k.center * 100 - BLACK_WIDTH / 2 })),
].sort((a, b) => a.midi - b.midi);

/** Centre of a key, as a fraction (0–1) of the keyboard width. */
function keyCenter(midi: number): number {
  const black = LAYOUT.blacks.find((k) => k.midi === midi);
  if (black) return black.center;
  const index = LAYOUT.whites.findIndex((k) => k.midi === midi);
  return (Math.max(0, index) + 0.5) / LAYOUT.whites.length;
}

export default function Piano({ settings, active, lastQuestion, replay = null }: PianoProps) {
  const { t, noteName, spokenNoteName } = useI18n();
  const boardRef = useRef<HTMLDivElement>(null);
  const centered = useRef(false);
  const layout = LAYOUT;
  const [pressed, setPressed] = useState<ReadonlySet<number>>(new Set());
  // Notes held at the latest key press: they stay in the readout after the keys are released.
  const [shown, setShown] = useState<readonly number[]>([]);
  // Keys of the last question while it is being replayed (start outlined, target filled).
  const [marked, setMarked] = useState<{ start: number; end: number } | null>(null);
  // The keyboard is a single tab stop (roving tabindex): the arrow keys move between the keys.
  const [focusKey, setFocusKey] = useState(MIDDLE_C);
  const keyRefs = useRef(new Map<number, HTMLButtonElement>());

  const held = useRef(new Map<number, HeldNote>());
  const optionsRef = useRef({ volume: settings.volume, timbre: settings.timbre });
  useEffect(() => {
    optionsRef.current = { volume: settings.volume, timbre: settings.timbre };
  }, [settings.volume, settings.timbre]);

  const press = useCallback((midi: number) => {
    if (held.current.has(midi)) return;
    // The first touch unlocks the AudioContext (iOS requires a user gesture).
    void unlockAudio();
    const note = startHeldNote(midi, optionsRef.current);
    if (!note) return;
    held.current.set(midi, note);
    setPressed((prev) => new Set(prev).add(midi));
    setShown([...held.current.keys()].sort((a, b) => a - b));
    setMarked(null);
  }, []);

  const release = useCallback((midi: number) => {
    const note = held.current.get(midi);
    if (!note) return;
    held.current.delete(midi);
    note.release();
    setPressed((prev) => {
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  const releaseAll = useCallback(() => {
    for (const midi of [...held.current.keys()]) release(midi);
  }, [release]);

  // A replay of the other domain stops with the page: out of view or unmounted (e.g. the first setup re-run).
  const onStopRef = useRef(replay?.onStop);
  useEffect(() => {
    onStopRef.current = replay?.onStop;
  }, [replay?.onStop]);
  useEffect(() => {
    if (!active) onStopRef.current?.();
  }, [active]);
  useEffect(() => () => onStopRef.current?.(), []);

  // Out of view, in the background or on unmount no note is left hanging.
  useEffect(() => {
    if (!active) releaseAll();
  }, [active, releaseAll]);
  useEffect(() => {
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, [releaseAll]);

  // On opening, middle C is in the middle of the view.
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const center = () => {
      if (el.clientWidth === 0) return;
      const index = layout.whites.findIndex((k) => k.isMiddleC);
      const keyPx = (el.scrollWidth / layout.whites.length);
      el.scrollLeft = (index + 0.5) * keyPx - el.clientWidth / 2;
    };
    center();
    // Page not measured yet (width 0): centre at the first valid measurement.
    const observer = new ResizeObserver(() => {
      if (!centered.current && el.clientWidth > 0) {
        centered.current = true;
        center();
      }
    });
    observer.observe(el);
    if (el.clientWidth > 0) centered.current = true;
    return () => observer.disconnect();
  }, [layout]);

  // Computer keyboard: A = middle C. A layout effect, so the keys work from the same commit that shows the
  // page as active: a passive effect runs later, and a key pressed in between (busy main thread) was lost.
  useLayoutEffect(() => {
    if (!active) return;
    const midiFor = (e: KeyboardEvent): number | undefined => {
      if (e.ctrlKey || e.metaKey || e.altKey) return undefined;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, dialog, [contenteditable="true"]')) return undefined;
      const offset = COMPUTER_KEYS[e.key.toLowerCase()];
      if (offset === undefined) return undefined;
      const midi = MIDDLE_C + offset;
      return midi >= FIRST_KEY && midi <= LAST_KEY ? midi : undefined;
    };
    const onDown = (e: KeyboardEvent) => {
      const midi = midiFor(e);
      if (midi === undefined || e.repeat) return;
      e.preventDefault();
      press(midi);
    };
    const onUp = (e: KeyboardEvent) => {
      const midi = midiFor(e);
      if (midi !== undefined) release(midi);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [active, press, release]);

  function replayLast(): void {
    if (!lastQuestion) return;
    releaseAll();
    void unlockAudio();
    const { startMidi, endMidi, direction } = lastQuestion;
    void playInterval(startMidi, endMidi, direction, playOptions(settings)).catch(() => undefined);
    setMarked({ start: startMidi, end: endMidi });
    setShown([Math.min(startMidi, endMidi), Math.max(startMidi, endMidi)]);
    const el = boardRef.current;
    if (el) {
      const center = ((keyCenter(startMidi) + keyCenter(endMidi)) / 2) * el.scrollWidth;
      el.scrollTo({ left: center - el.clientWidth / 2, behavior: 'smooth' });
    }
  }

  const separator = t(shown.length === 2 ? 'piano.rangeSep' : 'piano.listSep');
  const heldInterval = shown.length === 2 ? intervalBetween(shown[0]!, shown[1]!) : null;

  /**
   * Fill of a key. While the last question is shown, only its keys stand out (start outlined, target
   * filled) and middle C loses its colour, so it cannot be mistaken for the target.
   */
  const keyFill = (midi: number, black: boolean, on: boolean, middleC = false): string => {
    // Pressed white key: a light tint of the accent (keys stay white and black in every theme).
    if (on) return black ? 'bg-accent' : middleC && !marked ? 'bg-accent-hover' : 'bg-[color-mix(in_srgb,var(--accent)_40%,white)]';
    if (marked?.end === midi) return 'bg-accent-key';
    if (marked?.start === midi) return `${black ? 'bg-zinc-900' : 'bg-accent-soft'} ring-4 ring-inset ring-accent-key`;
    if (middleC && !marked) return 'bg-accent';
    return black ? 'bg-zinc-900' : 'bg-white';
  };

  /** Pointer events of a key: multi-touch, and release even if the finger leaves the key. */
  const keyHandlers = (midi: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      setFocusKey(midi);
      press(midi);
    },
    onPointerUp: () => release(midi),
    onPointerCancel: () => release(midi),
    onPointerLeave: () => release(midi),
    onKeyDown: (e: React.KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        press(midi);
        return;
      }
      const next = navigateKey(midi, e.key);
      if (next === undefined) return;
      e.preventDefault();
      setFocusKey(next);
      keyRefs.current.get(next)?.focus();
    },
    onFocus: () => setFocusKey(midi),
    onKeyUp: (e: React.KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') release(midi);
    },
    onBlur: () => release(midi),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <section aria-label={t('piano.keyboard')} className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-3 py-6 short-landscape:max-w-none short-landscape:gap-1 short-landscape:py-1">
      <div className="flex min-h-12 items-center justify-between gap-3 px-1">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 tabular-nums">
          {shown.length > 0 && (
            <>
              <span aria-hidden="true" className="font-display text-xl font-bold">{shown.map(noteName).join(separator)}</span>
              <span className="sr-only">{shown.map(spokenNoteName).join(separator)}</span>
            </>
          )}
          {heldInterval && (
            <span className="truncate text-sm font-semibold text-accent-text">
              {intervalName(t, heldInterval.intervalId)}
              {heldInterval.octaves > 0 && ` ${t('piano.plusOctaves', { n: heldInterval.octaves })}`}
            </span>
          )}
        </p>
        {replay && (
          <button
            type="button"
            onClick={() => {
              releaseAll();
              replay.onReplay();
            }}
            aria-label={t('piano.replayLast', { name: replay.label })}
            className={CHIP}
          >
            <PlayIcon className="text-accent-text" />
            {replay.label}
          </button>
        )}
        {lastQuestion && (
          <button
            type="button"
            onClick={replayLast}
            aria-label={t('piano.replayLast', { name: intervalName(t, lastQuestion.intervalId) })}
            className={CHIP}
          >
            <PlayIcon className="text-accent-text" />
            <ModeIcon mode={lastQuestion.direction} className="text-accent-text" />
            {intervalShort(t, lastQuestion.intervalId)}
          </button>
        )}
      </div>
      <div
        ref={boardRef}
        role="group"
        aria-label={t('piano.keyboard')}
        className="h-[clamp(14rem,55dvh,28rem)] short-landscape:h-[max(9rem,calc(100dvh-12.75rem))] w-full select-none overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-b-2xl rounded-t-lg border border-line [-webkit-touch-callout:none]"
      >
        <div className="relative h-full bg-line" style={{ width: `${WHITE_COUNT * WHITE_REM}rem` }}>
          {KEYS.map((k) => {
            const on = pressed.has(k.midi);
            return (
              <button
                key={k.midi}
                ref={(el) => {
                  if (el) keyRefs.current.set(k.midi, el);
                  else keyRefs.current.delete(k.midi);
                }}
                type="button"
                tabIndex={k.midi === focusKey ? 0 : -1}
                aria-label={spokenNoteName(k.midi)}
                aria-pressed={on}
                {...keyHandlers(k.midi)}
                style={
                  k.black
                    ? { left: `${k.left}%`, width: `${BLACK_WIDTH}%` }
                    : { left: `${k.left}%`, width: `calc(${100 / WHITE_COUNT}% - 1px)` }
                }
                // Focus ring inside the key (the board clips anything outside), neutral so it shows on every fill.
                className={`absolute top-0 touch-pan-x rounded-b-md transition-colors focus-visible:-outline-offset-4 ${
                  k.black
                    ? 'z-10 h-3/5 border border-t-0 border-black/60 shadow-md focus-visible:outline-white'
                    : 'h-full focus-visible:outline-zinc-900'
                } ${keyFill(k.midi, k.black, on, k.middleC)}`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
