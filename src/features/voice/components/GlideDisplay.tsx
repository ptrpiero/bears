import { useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
import { heightOf, type Scale } from '../logic/display';
import { glideAt, glidePath, type Glide } from '../logic/glide';
import type { VoiceDrawing } from './PitchDisplay';
import PitchNames, { type PitchName } from './PitchNames';

/**
 * The picture of a glide: the curve in blue between its two notes, and the voice in amber over it. Time runs to the right for
 * as long as the glide, so the voice line is drawn at the pace of the curve.
 */
export default function GlideDisplay({ ref, label, scale, glide, names, small, sounding, pace }: {
  ref: Ref<VoiceDrawing>;
  /** Everything the picture says, in words. */
  label: string;
  scale: Scale;
  glide: Glide;
  names: readonly PitchName[];
  /** A small glide has the room to be drawn thicker. */
  small: boolean;
  /** The app is playing it: it is filled. */
  sounding: boolean;
  /**
   * A dot goes along the curve, for a voice that may not be seen: `second` is the seconds gone by, which are all that moves it
   * where motion is reduced. The voice then has no dot of its own. Null: no pace is set now; undefined: never.
   */
  pace?: { second: number } | null;
}) {
  const voice = useRef<SVGPathElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const paced = pace !== undefined;
  useImperativeHandle(ref, () => ({
    draw([line], live) {
      voice.current?.setAttribute('d', line?.path ?? '');
      const now = live && !paced ? line?.dot : null;
      if (!dot.current) return;
      dot.current.hidden = !now;
      if (now) {
        dot.current.style.left = `${now.x}%`;
        dot.current.style.top = `${now.y}%`;
      }
    },
  }), [paced]);
  const curve = glidePath(glide, scale);
  const [low, high] = [`${heightOf(glide.low, scale)}%`, `${heightOf(glide.high, scale)}%`];
  const line = { d: curve, vectorEffect: 'non-scaling-stroke' } as const;

  return (
    <div role="img" aria-label={label} className="absolute inset-x-0 top-10 bottom-12.5 short-portrait:top-7.5 short-portrait:bottom-10 short-landscape:top-7.5 short-landscape:bottom-10">
      <PitchNames names={names} scale={scale} />
      <div className="absolute inset-y-0 right-8.5 left-17.5">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" strokeLinecap="round" strokeLinejoin="round" className="absolute inset-0 size-full overflow-visible">
          <path {...line} className={`stroke-accent-strong ${small ? '[stroke-width:48] short-portrait:[stroke-width:38] short-landscape:[stroke-width:38]' : '[stroke-width:38]'}`} />
          <path {...line} className={`${sounding ? 'stroke-accent' : 'stroke-accent-soft'} ${small ? '[stroke-width:44] short-portrait:[stroke-width:34] short-landscape:[stroke-width:34]' : '[stroke-width:34]'}`} />
          {!sounding && <path {...line} strokeWidth="2" strokeDasharray="2 7" className="stroke-accent-strong" />}
          <path ref={voice} vectorEffect="non-scaling-stroke" strokeWidth="5" className="stroke-secondary" />
        </svg>
        <span ref={dot} hidden className="absolute size-5.5 -translate-1/2 rounded-full border-2 border-surface bg-secondary" />
        {pace && (
          <span
            style={{
              left: `${(pace.second * 100_000) / glide.ms}%`,
              top: `${heightOf(glideAt(glide, pace.second * 1000), scale)}%`,
              animationDuration: `${glide.ms}ms`,
              '--glide-low': low,
              '--glide-high': high,
            } as CSSProperties}
            className="absolute size-6.75 -translate-1/2 rounded-full border-3 border-surface bg-accent-strong motion-safe:animate-glide"
          />
        )}
      </div>
    </div>
  );
}
