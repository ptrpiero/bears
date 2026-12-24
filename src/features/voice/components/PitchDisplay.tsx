import { useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import type { Sample } from '../../../core/singing/logic/attempt';
import { ArrowDownIcon, ArrowUpIcon } from '../../../core/ui/components/viewIcons';
import { heightOf, voiceLine, type Scale, type Window } from '../logic/display';

/** Draws the voice; called with every frame, so it writes to the elements and never to React state. */
export interface VoiceDrawing {
  /** `dot`: the voice is live and its end is marked. No samples: nothing is drawn. */
  draw: (samples: readonly Sample[], window: Window, dot: boolean) => void;
}

/** A note to sing. */
export interface DisplayNote {
  midi: number;
  /** Where it begins and ends in the width, from 0 to 1. */
  from: number;
  to: number;
}

/** More seconds than this do not fit under a note on the narrowest phone. */
const MOST_NUMBERS = 7;

/**
 * The one picture of every singing exercise: the notes to sing in blue, their names at the left edge, and the voice in
 * amber over them. `scale` stays the same for a whole exercise, so nothing moves from Ready to Result.
 */
export default function PitchDisplay({ ref, label, scale, noteCents, notes, names, seconds, sounding = false, arrow, children }: {
  ref: Ref<VoiceDrawing>;
  /** Everything the picture says, in words. */
  label: string;
  scale: Scale;
  /** How tall a note is drawn: the band the voice has to stay in. */
  noteCents: number;
  notes: readonly DisplayNote[];
  /** What the left edge says, once per pitch. */
  names: readonly { midi: number; name: string }[];
  /** A long note: its centre line, and a number under each second (every other one when they are too many for a phone). */
  seconds?: number;
  /** The app is playing the notes: they are filled. */
  sounding?: boolean;
  /** Which way to go, next to where the voice was (per cent of the plot, `logic/display.ts`). */
  arrow?: { x: number; y: number; up: boolean } | null;
  /** Over the lower part, such as the seconds held. Part of the picture: say it elsewhere too. */
  children?: ReactNode;
}) {
  const path = useRef<SVGPathElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  useImperativeHandle(ref, () => ({
    draw(samples, window, live) {
      const line = voiceLine(samples, scale, window);
      path.current?.setAttribute('d', line.path);
      const end = live ? line.dot : null;
      if (!dot.current) return;
      dot.current.hidden = !end;
      if (end) {
        dot.current.style.left = `${end.x}%`;
        dot.current.style.top = `${end.y}%`;
      }
    },
  }), [scale]);
  const height = noteCents / scale.semitones;

  return (
    <div role="img" aria-label={label} className="absolute inset-0">
      {names.map(({ midi, name }) => (
        <span key={midi} style={{ top: `${heightOf(midi, scale)}%` }} className="absolute left-0 w-15.5 -translate-y-1/2 text-center text-xl leading-none font-extrabold short-landscape:text-lg">{name}</span>
      ))}
      <div className="absolute inset-y-0 right-4 left-15.5">
        {notes.map(({ midi, from, to }, i) => (
          <span
            key={i}
            style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%`, top: `${heightOf(midi, scale)}%`, height: `${height}%` }}
            className={`absolute flex -translate-y-1/2 items-center rounded-2xl border-2 border-accent-strong px-2 ${sounding ? 'bg-accent' : 'bg-accent-soft'}`}
          >
            {seconds !== undefined && (
              <>
                {!sounding && (
                  <svg className="h-0.5 w-full overflow-visible stroke-accent-strong">
                    <line x2="100%" y1="1" y2="1" strokeWidth="2" strokeDasharray="0.1 7" strokeLinecap="round" />
                  </svg>
                )}
                <span className="absolute inset-x-0 top-full mt-2 text-[0.9375rem] leading-none text-muted tabular-nums">
                  {Array.from({ length: seconds }, (_, i) => i + 1).filter((n) => seconds <= MOST_NUMBERS || (seconds - n) % 2 === 0).map((n) => (
                    <span
                      key={n}
                      style={n < seconds ? { left: `${(n / seconds) * 100}%` } : undefined}
                      className={`absolute ${n < seconds ? '-translate-x-1/2' : 'right-1'}`}
                    >
                      {n}
                    </span>
                  ))}
                </span>
              </>
            )}
          </span>
        ))}
        {/* The voice keeps clear of the ends of the notes, and its width however the box is stretched. */}
        <div className="absolute inset-x-2 inset-y-0">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <path ref={path} fill="none" vectorEffect="non-scaling-stroke" className="stroke-secondary [stroke-width:5]" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span ref={dot} hidden className="absolute size-5.5 -translate-1/2 rounded-full border-2 border-surface bg-secondary" />
          {arrow && (
            <span style={{ left: `${Math.min(97, arrow.x)}%`, top: `${arrow.y}%` }} className={`absolute -translate-x-1/2 text-[2rem] ${arrow.up ? 'mt-5' : '-mt-13'}`}>
              {arrow.up ? <ArrowUpIcon /> : <ArrowDownIcon />}
            </span>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
