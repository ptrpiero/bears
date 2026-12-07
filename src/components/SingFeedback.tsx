import type { RefObject } from 'react';
import { useI18n } from '../i18n';
import { gaugePosition, GAUGE_TOLERANCES, GUIDE_RANGE_CENTS } from '../logic/attempt';
import { buildLayout, stripRange } from '../logic/piano';
import { MAX_POINTS } from '../logic/score';
import { noteName } from '../logic/singing';
import { MicIcon, StarIcon } from './icons';

/**
 * Stelle del quesito: prima della riuscita quelle ancora ottenibili (contorno), poi quelle
 * guadagnate (piene). Colore secondario: è un riconoscimento, non un giudizio.
 */
export function Stars({ value, earned, className = '' }: { value: number; earned: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <span
      role="img"
      aria-label={t(value === 1 ? 'sing.stars.one' : 'sing.stars', { n: value })}
      className={`inline-flex items-center gap-0.5 ${className}`}
    >
      {Array.from({ length: MAX_POINTS }, (_, i) => {
        const on = i < value;
        return (
          <StarIcon
            key={i}
            filled={on && earned}
            strokeWidth={on ? 2 : 1.5}
            style={on && earned ? { animationDelay: `${i * 90}ms` } : undefined}
            className={`transition-colors ${on ? 'text-secondary' : 'text-line'} ${
              on && earned ? 'motion-safe:animate-flame' : ''
            }`}
          />
        );
      })}
    </span>
  );
}

/** Linee dei semitoni dentro la corsia (in cent dalla nota d'arrivo). */
const GRID = [-200, -100, 100, 200];

/**
 * Guida dal vivo: corsia verticale con la fascia della nota d'arrivo (ampia quanto la tolleranza)
 * al centro e un punto che segue la voce. Il punto è aggiornato da fuori tramite `dotRef`, senza
 * rendering a ogni fotogramma.
 */
export function GuideLane({
  tolerance,
  dotRef,
  active,
  range = GUIDE_RANGE_CENTS,
  label,
}: {
  tolerance: number;
  dotRef: RefObject<HTMLSpanElement | null>;
  /** Recording in progress: the dot may appear. */
  active: boolean;
  /** Cents from the centre to the top (and bottom) edge of the lane. */
  range?: number;
  /** Accessible name; defaults to the sing guide. */
  label?: string;
}) {
  const { t } = useI18n();
  const toPct = (cents: number) => 50 - (cents / (2 * range)) * 100;
  const band = (tolerance / range) * 50;
  return (
    <div
      role="img"
      aria-label={label ?? t('sing.guide')}
      className={`relative min-h-40 w-20 shrink-0 short-landscape:min-h-36 overflow-hidden rounded-2xl border border-line bg-surface-2 transition-opacity ${
        active ? '' : 'opacity-70'
      }`}
    >
      {GRID.filter((c) => Math.abs(c) < range).map((c) => (
        <span key={c} aria-hidden="true" className="absolute inset-x-3 h-px bg-line" style={{ top: `${toPct(c)}%` }} />
      ))}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -translate-y-1/2 border-y-2 border-accent bg-accent/25"
        style={{ top: '50%', height: `${band * 2}%` }}
      />
      <span
        ref={dotRef}
        aria-hidden="true"
        className="absolute left-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary opacity-0 shadow-md shadow-secondary/40 transition-[top,opacity] duration-75 ease-linear"
        style={{ top: '50%' }}
      />
    </div>
  );
}

/** Scarto della nota cantata rispetto alla tolleranza: barra con la zona intonata e il punto della voce. */
export function CentsGauge({ errorCents, tolerance }: { errorCents: number; tolerance: number }) {
  const { t, language } = useI18n();
  const rounded = Math.round(errorCents);
  const value = `${rounded > 0 ? '+' : rounded < 0 ? '−' : '±'}${Math.abs(rounded)}`;
  const zone = (1 / GAUGE_TOLERANCES) * 100;
  return (
    <div className="flex w-full max-w-xs items-center gap-3">
      <div
        role="img"
        aria-label={t('sing.centsLabel', { value, n: tolerance })}
        className="relative h-3 flex-1 rounded-full bg-surface-2"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0 rounded-full bg-accent/30 ring-1 ring-accent/60"
          style={{ left: `${50 - zone / 2}%`, width: `${zone}%` }}
        />
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-accent" />
        <span
          aria-hidden="true"
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-secondary"
          style={{ left: `${gaugePosition(errorCents, tolerance) * 100}%` }}
        />
      </div>
      <span aria-hidden="true" className="w-20 text-right text-sm font-semibold whitespace-nowrap tabular-nums" lang={language}>
        {t('sing.cents', { value })}
      </span>
    </div>
  );
}

/**
 * Striscia di tastiera del risultato: nota di partenza (contorno), nota d'arrivo (piena, colore
 * delle azioni e della riproduzione) e nota cantata (punto del colore della voce).
 */
export function KeyStrip({ start, target, sung }: { start: number; target: number; sung: number }) {
  const { t, language } = useI18n();
  const sungKey = Math.round(sung);
  const [first, last] = stripRange([start, target, sungKey]);
  const { whites, blacks } = buildLayout(first, last);
  const blackWidth = (0.62 / whites.length) * 100;

  const marks = (midi: number, black: boolean) => (
    <>
      {midi === sungKey && (
        <span
          aria-hidden="true"
          className={`absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 bg-secondary ${
            black ? 'size-3.5 border-slate-900' : 'size-4 border-white'
          }`}
        />
      )}
    </>
  );

  const fill = (midi: number, black: boolean): string => {
    if (midi === target) return 'bg-accent';
    if (midi === start) return black ? 'bg-slate-900 ring-3 ring-inset ring-accent' : 'bg-white ring-3 ring-inset ring-accent';
    return black ? 'bg-slate-900' : 'bg-white';
  };

  return (
    <div
      role="img"
      aria-label={t('sing.keys', {
        start: noteName(start, language),
        target: noteName(target, language),
        sung: noteName(sungKey, language),
      })}
      className="relative h-24 w-full max-w-xs overflow-hidden rounded-b-xl rounded-t-md border border-line bg-line short-landscape:h-16"
    >
      <div className="flex h-full gap-px">
        {whites.map((k) => (
          <span key={k.midi} className={`relative flex-1 rounded-b-md ${fill(k.midi, false)}`}>
            {marks(k.midi, false)}
          </span>
        ))}
      </div>
      {blacks.map((k) => (
        <span
          key={k.midi}
          className={`absolute top-0 h-3/5 rounded-b-md border border-t-0 border-black/60 ${fill(k.midi, true)}`}
          style={{ left: `${k.center * 100 - blackWidth / 2}%`, width: `${blackWidth}%` }}
        >
          {marks(k.midi, true)}
        </span>
      ))}
    </div>
  );
}

/** Senza guida: durante il tentativo si vede solo che il microfono sente la voce (anello che pulsa con il volume). */
export function VoiceRing({ ringRef }: { ringRef: RefObject<HTMLSpanElement | null> }) {
  const { t } = useI18n();
  return (
    <div role="img" aria-label={t('sing.listening')} className="relative grid size-32 place-items-center">
      <span
        ref={ringRef}
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-secondary/25 transition-transform duration-100"
      />
      <span className="relative grid size-24 place-items-center rounded-full border-2 border-secondary/60 bg-surface text-4xl text-secondary-text">
        <MicIcon />
      </span>
    </div>
  );
}
