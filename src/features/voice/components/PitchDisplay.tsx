import { useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import { ArrowDownIcon, ArrowUpIcon } from '../../../core/ui/components/viewIcons';
import { heightOf, type Line, type Scale } from '../logic/display';
import PitchNames, { type PitchName } from './PitchNames';

/** Draws the voice; called with every frame, so it writes to the elements and never to React state. */
export interface VoiceDrawing {
  /**
   * `lines`: the voice over each note, in the note's own width; none, and nothing is drawn. `live`: where the voice is now
   * is marked. `current`: the note it is on, outlined: for a turn sung without the line, and for notes too short to tell by the dot.
   */
  draw: (lines: readonly Line[], live: boolean, current?: number | null) => void;
}

/** A note to sing. */
export interface DisplayNote {
  midi: number;
  /** Where it begins and ends in the width, from 0 to 1. */
  from: number;
  to: number;
}

interface Arrow {
  x: number;
  y: number;
  up: boolean;
}

/** What the picture is of. */
type Picture =
  /** Several short notes, each on the line of its pitch. */
  | {
    kind: 'notes';
    scale: Scale;
    /** How tall a note is drawn: the band the voice has to stay in. */
    noteCents: number;
    notes: readonly DisplayNote[];
    /** What the left edge says, once per pitch. */
    names: readonly PitchName[];
    /** The note the app is playing: it is filled, and so are the ones before it. */
    sounding: number | null;
    /** Which way to go from where the voice was (per cent, over the note `on`, which is outlined). `beside`: next to the note,
     * where there is no room beyond the voice. */
    arrow?: Arrow & { on: number; beside: 'left' | 'right' | null } | null;
    /** The voice stays in the background: there is no single thing to say about it. */
    faint?: boolean;
  }
  /** One note as wide as the picture, with its centre line. */
  | {
    kind: 'long';
    scale: Scale;
    noteCents: number;
    note: PitchName;
    /** A number under each second to hold, or under every other one when they are too many for a phone. */
    seconds?: number;
    sounding: boolean;
    arrow?: Arrow | null;
  }
  /** Any note will do: only the voice is drawn. */
  | { kind: 'free' };

/** More seconds than this do not fit under a note on the narrowest phone. */
const MOST_NUMBERS = 7;

/** The place of the voice when it is not divided into notes. */
const WHOLE = [{ from: 0, to: 1 }];

const boxClass = 'absolute flex -translate-y-1/2 items-center';

/**
 * The picture of every singing exercise made of notes (a glide has its own, `GlideDisplay`): the notes to sing in blue, their
 * names at the left edge, and the voice in amber over them. `scale` stays the same for a whole exercise, so nothing moves from
 * Ready to Result.
 */
export default function PitchDisplay({ ref, label, children, ...picture }: {
  ref: Ref<VoiceDrawing>;
  /** Everything the picture says, in words. */
  label: string;
  /** Over the lower part, such as the seconds held. Part of the picture: say it elsewhere too. */
  children?: ReactNode;
} & Picture) {
  const boxes = useRef<(HTMLSpanElement | null)[]>([]);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  useImperativeHandle(ref, () => ({
    draw(lines, live, current = null) {
      paths.current.forEach((path, i) => path?.setAttribute('d', lines[i]?.path ?? ''));
      boxes.current.forEach((box, i) => box?.toggleAttribute('data-current', i === current));
      dots.current.forEach((dot, i) => {
        const now = live ? lines[i]?.dot : null;
        if (!dot) return;
        dot.hidden = !now;
        if (now) {
          dot.style.left = `${now.x}%`;
          dot.style.top = `${now.y}%`;
        }
      });
    },
  }), []);
  const { kind } = picture;
  const whole = kind !== 'notes';
  const places = kind === 'notes' ? picture.notes : WHOLE;
  const arrow = kind === 'notes' ? picture.arrow : kind === 'long' && picture.arrow ? { ...picture.arrow, on: 0, beside: null } : null;
  const faint = kind === 'notes' && picture.faint;
  /** Neighbours keep 6 px between them. */
  const width = (from: number, to: number): string => (whole ? '100%' : `calc(${(to - from) * 100}% - 6px)`);

  return (
    <div role="img" aria-label={label} className="absolute inset-0">
      {kind !== 'free' && <PitchNames names={kind === 'long' ? [picture.note] : picture.names} scale={picture.scale} long={whole} />}
      <div className={`absolute inset-y-0 ${kind === 'free' ? 'inset-x-4' : whole ? 'right-4 left-15.5' : 'right-3.5 left-14.5'}`}>
        {kind === 'long' && <LongNote {...picture} />}
        {kind === 'notes' && picture.notes.map(({ midi, from, to }, i) => (
          <span
            key={i}
            ref={(el) => { boxes.current[i] = el; }}
            style={{ left: `${from * 100}%`, width: width(from, to), ...band(midi, picture) }}
            // 10 px, not the 14 of `rounded-chip`: these are under 30 px tall on a small phone, and would turn into pills.
            className={`${boxClass} rounded-[0.625rem] data-current:border-3 ${arrow?.on === i ? 'border-3 border-ink' : `border-accent-strong ${picture.sounding === i ? 'border-3' : 'border-2'}`} ${picture.sounding !== null && i <= picture.sounding ? 'bg-accent' : 'bg-accent-soft'}`}
          />
        ))}
        {/* The voice keeps clear of the ends of its note, and its width however the box is stretched. */}
        {places.map(({ from, to }, i) => (
          <span key={i} style={{ left: `${from * 100}%`, width: width(from, to) }} className="absolute inset-y-0">
            <span className={`absolute inset-y-0 ${whole ? 'inset-x-2' : 'inset-x-[3px]'}`}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                <path ref={(el) => { paths.current[i] = el; }} fill="none" vectorEffect="non-scaling-stroke" className={`stroke-secondary ${whole ? '[stroke-width:5]' : '[stroke-width:4]'} ${faint ? 'opacity-40' : ''}`} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span ref={(el) => { dots.current[i] = el; }} hidden className={`absolute -translate-1/2 rounded-full border-2 border-surface bg-secondary ${whole ? 'size-5.5' : 'size-4.5'}`} />
              {arrow?.on === i && (
                <span
                  style={{ left: arrow.beside ? undefined : `${Math.min(97, arrow.x)}%`, top: `${arrow.y}%` }}
                  className={`absolute ${whole ? 'text-[2rem]' : 'text-[2.5rem]'} ${arrow.beside ? `-translate-y-1/2 ${arrow.beside === 'left' ? 'right-full mr-1' : 'left-full ml-1'}` : `-translate-x-1/2 ${whole ? (arrow.up ? 'mt-5' : '-mt-13') : arrow.up ? 'mt-2' : '-mt-12'}`}`}
                >
                  {arrow.up ? <ArrowUpIcon /> : <ArrowDownIcon />}
                </span>
              )}
            </span>
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

/** Where a note stands, and how tall it is. */
const band = (midi: number, { scale, noteCents }: { scale: Scale; noteCents: number }) => ({ top: `${heightOf(midi, scale)}%`, height: `${noteCents / scale.semitones}%` });

function LongNote({ note, seconds = 0, sounding, ...view }: Extract<Picture, { kind: 'long' }>) {
  return (
    <span style={band(note.midi, view)} className={`${boxClass} inset-x-0 rounded-chip border-2 border-accent-strong px-2 ${sounding ? 'bg-accent' : 'bg-accent-soft'}`}>
      {!sounding && (
        <svg className="h-0.5 w-full overflow-visible stroke-accent-strong">
          <line x2="100%" y1="1" y2="1" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
        </svg>
      )}
      <span className="absolute inset-x-0 top-full mt-3 text-[0.9375rem] leading-none text-muted tabular-nums">
        {Array.from({ length: seconds }, (_, i) => i + 1).filter((n) => seconds <= MOST_NUMBERS || (seconds - n) % 2 === 0).map((n) => (
          <span key={n} style={n < seconds ? { left: `${(n / seconds) * 100}%` } : undefined} className={`absolute ${n < seconds ? '-translate-x-1/2' : 'right-1'}`}>
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}
