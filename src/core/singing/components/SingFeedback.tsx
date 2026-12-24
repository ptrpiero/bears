import type { RefObject } from 'react';
import { useI18n } from '../../i18n';
import { formatSignedCents } from '../../i18n/format';
import { gaugePosition, GAUGE_TOLERANCES, GUIDE_RANGE_CENTS } from '../logic/attempt';
import { MAX_POINTS } from '../logic/points';
import { HOLD_RING_LENGTH } from './holdRing';
import { MicIcon } from '../../ui/components/icons';
import { StarIcon } from '../../ui/components/viewIcons';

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
 * Live guide: a wide lane with the target note's band (as high as the tolerance) in the middle, a dot that follows the
 * voice and the trail it leaves. Dot and trail are updated from outside through their refs, without rendering on every
 * frame. `target` writes the note's name in the band, once the player asked for it.
 */
export function GuideLane({
  tolerance,
  dotRef,
  trailRef,
  target = null,
}: {
  tolerance: number;
  dotRef: RefObject<HTMLSpanElement | null>;
  trailRef: RefObject<SVGPathElement | null>;
  target?: string | null;
}) {
  const { t } = useI18n();
  const range = GUIDE_RANGE_CENTS;
  const toPct = (cents: number) => 50 - (cents / (2 * range)) * 100;
  const band = (tolerance / range) * 50;
  return (
    <div role="img" aria-label={t('sing.guide')} className="absolute inset-0">
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        {GRID.filter((c) => Math.abs(c) < range).map((c) => (
          <span key={c} className="absolute inset-x-0 h-px bg-line" style={{ top: `${toPct(c)}%` }} />
        ))}
        <span
          className="absolute inset-x-0 -translate-y-1/2 border-y-2 border-accent-strong bg-accent-soft"
          style={{ top: '50%', height: `${band * 2}%` }}
        />
        {target && <span className="absolute top-1/2 left-3.5 -translate-y-1/2 rounded-full bg-accent-soft px-1 text-[1.0625rem] font-extrabold text-accent-text">{target}</span>}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <path ref={trailRef} d="" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-secondary" />
        </svg>
        <span
          ref={dotRef}
          className="absolute left-3/4 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary opacity-0 outline-[3px] outline-offset-6 outline-secondary/45 transition-opacity duration-75"
          style={{ top: '50%' }}
        />
      </div>
    </div>
  );
}

/** Error of the sung note against the tolerance: a bar with the in-tune zone and the voice's dot. */
export function CentsGauge({ errorCents, tolerance }: { errorCents: number; tolerance: number }) {
  const { t, language, locale } = useI18n();
  const value = formatSignedCents(language, errorCents);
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
      <span aria-hidden="true" className="w-20 text-right text-sm font-bold whitespace-nowrap tabular-nums" lang={locale}>
        {t('sing.cents', { value })}
      </span>
    </div>
  );
}

/** Without the guide: during the attempt only shows that the microphone hears the voice (a ring pulsing with the volume). */
export function VoiceRing({ ringRef }: { ringRef: RefObject<HTMLSpanElement | null> }) {
  const { t } = useI18n();
  return (
    <div role="img" aria-label={t('sing.listening')} className="relative grid size-36 place-items-center short-landscape:size-24">
      <span
        ref={ringRef}
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-secondary/25 transition-transform duration-100"
      />
      <span className="relative grid size-26 short-landscape:size-16 short-landscape:text-2xl place-items-center rounded-full border border-line bg-surface shadow-card text-4xl text-secondary-text">
        <MicIcon />
      </span>
    </div>
  );
}

/**
 * Hold ring: an arc in the voice's colour that fills as a stable note is held. The singing
 * record button reaches full at NOTE_HOLD_MS and the range check uses its own hold threshold. It is a progress bar for assistive technology too. Updated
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
