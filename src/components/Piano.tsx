import { useCallback, useEffect, useRef, useState } from 'react';
import { startHeldNote, unlockAudio, type HeldNote } from '../audio/engine';
import { useI18n } from '../i18n';
import { buildLayout, COMPUTER_KEYS, FIRST_KEY, LAST_KEY, MIDDLE_C } from '../logic/piano';
import { noteName } from '../logic/singing';
import type { Settings } from '../storage';

interface PianoProps {
  settings: Settings;
  /** False quando la pagina è fuori vista: le note si fermano e la tastiera del computer è ignorata. */
  active: boolean;
}

/** Larghezza di un tasto bianco (rem): la tastiera intera scorre in orizzontale. */
const WHITE_REM = 2.75;
const LAYOUT = buildLayout();

export default function Piano({ settings, active }: PianoProps) {
  const { t, language } = useI18n();
  const boardRef = useRef<HTMLDivElement>(null);
  const centered = useRef(false);
  const layout = LAYOUT;
  const [pressed, setPressed] = useState<ReadonlySet<number>>(new Set());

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

  // All'apertura il Do centrale è al centro della vista.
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
    // Pagina non ancora misurata (larghezza 0): si centra alla prima misura valida.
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

  // Tastiera del computer: A = Do centrale.
  useEffect(() => {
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

  const whiteCount = layout.whites.length;
  const blackWidth = (0.6 / whiteCount) * 100;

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
    <section aria-label={t('piano.keyboard')} className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-6 short-landscape:max-w-none short-landscape:py-1">
      <div
        ref={boardRef}
        role="group"
        aria-label={t('piano.keyboard')}
        className="h-[clamp(14rem,55dvh,28rem)] short-landscape:h-[max(9rem,calc(100dvh-12rem))] w-full select-none overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-b-2xl rounded-t-lg border border-line [-webkit-touch-callout:none]"
      >
        <div className="relative h-full bg-line" style={{ width: `${whiteCount * WHITE_REM}rem` }}>
          <div className="flex h-full gap-px">
            {layout.whites.map((k) => {
              const on = pressed.has(k.midi);
              return (
                <button
                  key={k.midi}
                  type="button"
                  aria-label={noteName(k.midi, language)}
                  aria-pressed={on}
                  {...keyHandlers(k.midi)}
                  className={`flex min-w-0 flex-1 touch-pan-x rounded-b-md transition-colors ${
                    k.isMiddleC
                      ? on
                        ? 'bg-secondary-hover'
                        : 'bg-secondary'
                      : on
                        ? 'bg-sky-200'
                        : 'bg-white'
                  }`}
                />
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
                className={`absolute top-0 z-10 h-3/5 touch-pan-x rounded-b-md border border-t-0 border-black/60 shadow-md transition-colors ${
                  on ? 'bg-accent' : 'bg-slate-900'
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
