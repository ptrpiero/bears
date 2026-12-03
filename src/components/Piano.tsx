import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { startHeldNote, unlockAudio, type HeldNote } from '../audio/engine';
import { useI18n } from '../i18n';
import {
  buildLayout,
  clampPianoBase,
  COMPUTER_KEYS,
  DEFAULT_PIANO_BASE,
  maxPianoBase,
  PIANO_LOW,
} from '../logic/piano';
import { noteName } from '../logic/singing';
import type { Settings } from '../storage';
import { MinusIcon, PlusIcon } from './icons';

interface PianoProps {
  settings: Settings;
  /** False quando la pagina è fuori vista: le note si fermano e la tastiera del computer è ignorata. */
  active: boolean;
}

/** Sotto questa larghezza (px) la tastiera mostra una sola ottava. */
const WIDE_PX = 560;

function useOctaves(ref: React.RefObject<HTMLElement | null>): number {
  const [octaves, setOctaves] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      // Con larghezza 0 (pagina non ancora misurata) si mantiene il valore precedente.
      if (width > 0) setOctaves(width >= WIDE_PX ? 2 : 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return octaves;
}

export default function Piano({ settings, active }: PianoProps) {
  const { t, language } = useI18n();
  const boardRef = useRef<HTMLDivElement>(null);
  const octaves = useOctaves(boardRef);
  const [baseState, setBase] = useState(DEFAULT_PIANO_BASE);
  const base = clampPianoBase(baseState, octaves);
  const layout = useMemo(() => buildLayout(base, octaves), [base, octaves]);
  const [pressed, setPressed] = useState<ReadonlySet<number>>(new Set());
  const [last, setLast] = useState<number | null>(null);

  const held = useRef(new Map<number, HeldNote>());
  const optionsRef = useRef({ volume: settings.volume, timbre: settings.timbre });
  useEffect(() => {
    optionsRef.current = { volume: settings.volume, timbre: settings.timbre };
  }, [settings.volume, settings.timbre]);

  const press = useCallback((midi: number) => {
    if (held.current.has(midi)) return;
    // Il primo tocco sblocca l'AudioContext (iOS richiede un gesto utente).
    void unlockAudio();
    const note = startHeldNote(midi, optionsRef.current);
    if (!note) return;
    held.current.set(midi, note);
    setPressed((prev) => new Set(prev).add(midi));
    setLast(midi);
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

  // Fuori vista, in background o allo smontaggio nessuna nota resta appesa.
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

  // Cambiando ottava le note ancora tenute non avrebbero più un tasto da rilasciare.
  useEffect(() => {
    releaseAll();
  }, [base, octaves, releaseAll]);

  // Tastiera del computer.
  useEffect(() => {
    if (!active) return;
    const offsetFor = (e: KeyboardEvent): number | undefined => {
      if (e.ctrlKey || e.metaKey || e.altKey) return undefined;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, dialog, [contenteditable="true"]')) return undefined;
      const offset = COMPUTER_KEYS[e.key.toLowerCase()];
      return offset !== undefined && offset <= octaves * 12 ? offset : undefined;
    };
    const onDown = (e: KeyboardEvent) => {
      const offset = offsetFor(e);
      if (offset === undefined || e.repeat) return;
      e.preventDefault();
      press(base + offset);
    };
    const onUp = (e: KeyboardEvent) => {
      const offset = offsetFor(e);
      if (offset !== undefined) release(base + offset);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [active, base, octaves, press, release]);

  function shift(delta: number): void {
    setBase(clampPianoBase(base + delta * 12, octaves));
  }

  const whiteCount = layout.whites.length;
  const blackWidth = (0.6 / whiteCount) * 100;
  const rangeLabel = `${noteName(base, language)}–${noteName(base + octaves * 12, language)}`;

  /** Eventi puntatore di un tasto: tocco multiplo e rilascio anche se il dito esce dal tasto. */
  const keyHandlers = (midi: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      press(midi);
    },
    onPointerUp: () => release(midi),
    onPointerCancel: () => release(midi),
    onPointerLeave: () => release(midi),
    onKeyDown: (e: React.KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        press(midi);
      }
    },
    onKeyUp: (e: React.KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') release(midi);
    },
    onBlur: () => release(midi),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <section
      aria-labelledby="piano-title"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 py-6"
    >
      <div className="space-y-2 text-center">
        <h2 id="piano-title" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t('piano.title')}
        </h2>
        <p className="mx-auto max-w-sm text-balance text-muted">{t('piano.subtitle')}</p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            disabled={base <= PIANO_LOW}
            aria-label={t('piano.octaveDown')}
            className="grid size-11 place-items-center rounded-full text-lg transition-colors hover:bg-surface disabled:opacity-40"
          >
            <MinusIcon />
          </button>
          <span className="min-w-24 text-center text-sm font-semibold tabular-nums" aria-label={t('piano.range')}>
            {rangeLabel}
          </span>
          <button
            type="button"
            onClick={() => shift(1)}
            disabled={base >= maxPianoBase(octaves)}
            aria-label={t('piano.octaveUp')}
            className="grid size-11 place-items-center rounded-full text-lg transition-colors hover:bg-surface disabled:opacity-40"
          >
            <PlusIcon />
          </button>
        </div>
        <p className="text-right text-sm" aria-label={t('piano.lastNote')}>
          <span className="block text-xs text-muted">{t('piano.lastNote')}</span>
          <span className="font-display text-2xl font-bold tabular-nums">
            {last === null ? '—' : noteName(last, language)}
          </span>
        </p>
      </div>

      <div
        ref={boardRef}
        role="group"
        aria-label={t('piano.keyboard')}
        className="relative h-[clamp(11rem,38dvh,20rem)] w-full select-none overflow-hidden rounded-b-2xl rounded-t-lg border border-line bg-line [-webkit-touch-callout:none]"
      >
        <div className="flex h-full gap-px">
          {layout.whites.map((k) => {
            const on = pressed.has(k.midi);
            const full = noteName(k.midi, language);
            return (
              <button
                key={k.midi}
                type="button"
                aria-label={full}
                aria-pressed={on}
                {...keyHandlers(k.midi)}
                className={`flex min-w-0 flex-1 touch-none items-end justify-center rounded-b-md pb-2 text-[11px] font-semibold transition-colors ${
                  on ? 'bg-violet-200 text-violet-900' : 'bg-white text-slate-500'
                }`}
              >
                {/* Le etichette bianche restano su sfondo chiaro anche nel tema scuro. */}
                {k.isC ? full : full.replace(/\d+$/, '')}
              </button>
            );
          })}
        </div>
        {layout.blacks.map((k) => {
          const on = pressed.has(k.midi);
          return (
            <button
              key={k.midi}
              type="button"
              aria-label={noteName(k.midi, language)}
              aria-pressed={on}
              {...keyHandlers(k.midi)}
              style={{ left: `${k.center * 100 - blackWidth / 2}%`, width: `${blackWidth}%` }}
              className={`absolute top-0 z-10 h-3/5 touch-none rounded-b-md border border-t-0 border-black/60 shadow-md transition-colors ${
                on ? 'bg-accent' : 'bg-slate-900'
              }`}
            />
          );
        })}
      </div>

      <p className="hidden text-center text-xs text-muted [@media(hover:hover)_and_(pointer:fine)]:block">
        {t('piano.computerKeys')}
      </p>
    </section>
  );
}
