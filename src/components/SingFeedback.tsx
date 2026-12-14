import type { RefObject } from 'react';
import { useI18n } from '../i18n';
import { gaugePosition, GAUGE_TOLERANCES, GUIDE_RANGE_CENTS } from '../logic/attempt';
import { buildLayout, stripRange } from '../logic/piano';
import { MAX_POINTS } from '../logic/points';
import { noteName } from '../i18n/format';
import { HOLD_RING_LENGTH } from './holdRing';
import { MicIcon, StarIcon } from './icons';

/**
 * Stars of the round: before it is won those still available (outline), then those earned
 * (filled); the label says which. Secondary colour: a reward, not a judgement.
 */
export function Stars({ value, earned, className = '' }: { value: number; earned: boolean; className?: string }) {
  const { t } = useI18n();
  const key = earned ? 'sing.starsEarned' : 'sing.stars';
  return (
    <span
      role="img"
      aria-label={t.plural(key, value)}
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

/** Semitone lines inside the lane (in cents from the target note). */
const GRID = [-200, -100, 100, 200];

/**
 * Live guide: a vertical lane with the target note's band (as wide as the tolerance) in the middle
 * and a dot that follows the voice. The dot is updated from outside through `dotRef`, without
 * rendering on every frame.
 */
export function GuideLane({
  tolerance,
  dotRef,
  active,
}: {
  tolerance: number;
  dotRef: RefObject<HTMLSpanElement | null>;
  /** Recording in progress: the dot may appear. */
  active: boolean;
}) {
  const { t } = useI18n();
  const range = GUIDE_RANGE_CENTS;
  const toPct = (cents: number) => 50 - (cents / (2 * range)) * 100;
  const band = (tolerance / range) * 50;
  return (
    <div
      role="img"
      aria-label={t('sing.guide')}
      className={`relative min-h-40 w-20 shrink-0 short-landscape:min-h-16 overflow-hidden rounded-2xl border border-line bg-surface-2 transition-opacity ${
        active ? '' : 'opacity-70'
      }`}
    >
      {GRID.filter((c) => Math.abs(c) < range).map((c) => (
        <span key={c} aria-hidden="true" className="absolute inset-x-3 h-px bg-line" style={{ top: `${toPct(c)}%` }} />
      ))}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -translate-y-1/2 border-y-2 border-accent-strong bg-accent/25"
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

/** Error of the sung note against the tolerance: a bar with the in-tune zone and the voice's dot. */
export function CentsGauge({ errorCents, tolerance }: { errorCents: number; tolerance: number }) {
  const { t, locale } = useI18n();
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
          className="absolute inset-y-0 rounded-full bg-accent/30 ring-1 ring-accent-strong"
          style={{ left: `${50 - zone / 2}%`, width: `${zone}%` }}
        />
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-accent-strong" />
        <span
          aria-hidden="true"
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-secondary"
          style={{ left: `${gaugePosition(errorCents, tolerance) * 100}%` }}
        />
      </div>
      <span aria-hidden="true" className="w-20 text-right text-sm font-semibold whitespace-nowrap tabular-nums" lang={locale}>
        {t('sing.cents', { value })}
      </span>
    </div>
  );
}

/**
 * Keyboard strip of the result: start note (outline), target note (filled, in the colour of
 * actions and playback) and sung note (a dot in the voice's colour).
 */
export function KeyStrip({ hasOffer, start, target, sung }: { hasOffer: boolean; start: number; target: number; sung: number }) {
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
          className={`absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 border-zinc-900 bg-secondary ${
            black ? 'size-3.5' : 'size-4'
          }`}
        />
      )}
    </>
  );

  const fill = (midi: number, black: boolean): string => {
    if (midi === target) return 'bg-accent-key';
    if (midi === start) return black ? 'bg-zinc-900 ring-3 ring-inset ring-accent-key' : 'bg-white ring-3 ring-inset ring-accent-key';
    return black ? 'bg-zinc-900' : 'bg-white';
  };

  return (
    <div
      role="img"
      aria-label={t('sing.keys', {
        start: noteName(start, language),
        target: noteName(target, language),
        sung: noteName(sungKey, language),
      })}
      className={`relative h-24 w-full max-w-xs overflow-hidden rounded-b-xl rounded-t-md border border-line bg-line short-landscape:h-16 short-landscape:[@media(height<22rem)]:hidden ${hasOffer ? 'short-landscape:hidden' : ''}`}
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

/** Without the guide: during the attempt only shows that the microphone hears the voice (a ring pulsing with the volume). */
export function VoiceRing({ ringRef }: { ringRef: RefObject<HTMLSpanElement | null> }) {
  const { t } = useI18n();
  return (
    <div role="img" aria-label={t('sing.listening')} className="relative grid size-32 place-items-center short-landscape:size-16">
      <span
        ref={ringRef}
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-secondary/25 transition-transform duration-100"
      />
      <span className="relative grid size-24 short-landscape:size-12 short-landscape:text-xl place-items-center rounded-full border-2 border-secondary/60 bg-surface text-4xl text-secondary-text">
        <MicIcon />
      </span>
    </div>
  );
}

/**
 * Hold ring: an arc in the voice's colour that fills while a note is held, around the range
 * check's circle and the record button. It is a progress bar for assistive technology too. Updated
 * from outside with `setHoldRing`, without rendering on every frame: its props never change, so a
 * render leaves the values written there alone.
 */
export function HoldRing({
  ringRef,
  className = '',
}: {
  ringRef: RefObject<SVGSVGElement | null>;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <svg
      ref={ringRef}
      role="progressbar"
      aria-label={t('sing.noteHeld')}
      aria-valuemin={0}
      aria-valuemax={HOLD_RING_LENGTH}
      aria-valuenow={0}
      viewBox="0 0 100 100"
      className={`pointer-events-none -rotate-90 ${className}`}
    >
      <circle
        cx="50"
        cy="50"
        r="47"
        fill="none"
        strokeWidth="5"
        pathLength={HOLD_RING_LENGTH}
        strokeDasharray={HOLD_RING_LENGTH}
        strokeDashoffset={HOLD_RING_LENGTH}
        strokeLinecap="round"
        strokeOpacity={0}
        className="stroke-secondary"
      />
    </svg>
  );
}
