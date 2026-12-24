import { Fragment, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import { ArrowDownIcon, ArrowUpIcon } from '../../../core/ui/components/viewIcons';
import { heightOf, type Line, type Scale } from '../logic/display';

/** Draws the voice; called with every frame, so it writes to the elements and never to React state. */
export interface VoiceDrawing {
  /**
   * `lines`: the voice over each note, in the note's own width; none, and nothing is drawn. `live`: where the voice is now
   * is marked. `current`: the note it is on, outlined for a turn sung without the line.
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

/** More seconds than this do not fit under a note on the narrowest phone. */
const MOST_NUMBERS = 7;

interface Name {
  midi: number;
  name: string;
  /** Smaller, under the name: the pitch of a degree. */
  note?: string;
}

/**
 * The one picture of every singing exercise: the notes to sing in blue, their names at the left edge, and the voice in
 * amber over them. `scale` stays the same for a whole exercise, so nothing moves from Ready to Result. A single long note
 * counts its `seconds`; several short ones stand on a line per pitch.
 */
export default function PitchDisplay({ ref, label, scale, noteCents, notes, names, seconds, sounding = null, arrow, faint = false, free = false, children }: {
  ref: Ref<VoiceDrawing>;
  /** Everything the picture says, in words. */
  label: string;
  scale: Scale;
  /** How tall a note is drawn: the band the voice has to stay in. */
  noteCents: number;
  notes: readonly DisplayNote[];
  /** What the left edge says, once per pitch. */
  names: readonly Name[];
  /** A long note: its centre line, and a number under each second (every other one when they are too many for a phone); 0: no numbers. */
  seconds?: number;
  /** The note the app is playing: it is filled, and so are the ones before it. */
  sounding?: number | null;
  /** Which way to go from where the voice was (per cent, over the note `on`, which is outlined among several). `beside`:
   * next to it, where there is no room beyond the voice. */
  arrow?: { on: number; x: number; y: number; up: boolean; beside?: 'left' | 'right' | null } | null;
  /** The voice stays in the background: there is no single thing to say about it. */
  faint?: boolean;
  /** Any note will do: `notes` is only the place of the voice, and is not drawn. */
  free?: boolean;
  /** Over the lower part, such as the seconds held. Part of the picture: say it elsewhere too. */
  children?: ReactNode;
}) {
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
  const long = seconds !== undefined;
  const height = noteCents / scale.semitones;
  /** Neighbours keep 6 px between them. */
  const width = (from: number, to: number): string => (long ? `${(to - from) * 100}%` : `calc(${(to - from) * 100}% - 6px)`);

  return (
    <div role="img" aria-label={label} className="absolute inset-0">
      {names.map(({ midi, name, note }) => (
        <Fragment key={midi}>
          {!long && <span style={{ top: `${heightOf(midi, scale)}%` }} className="absolute right-2 left-12 h-[1.5px] -translate-y-1/2 bg-line" />}
          <span style={{ top: `${heightOf(midi, scale)}%` }} className={`absolute left-0 -translate-y-1/2 text-center text-xl leading-none font-extrabold ${long ? 'w-15.5 short-landscape:text-lg' : 'w-13'}`}>
            {name}
            {note && <span className="absolute inset-x-0 top-full mt-1.5 text-sm leading-none font-bold text-muted">{note}</span>}
          </span>
        </Fragment>
      ))}
      <div className={`absolute inset-y-0 ${free ? 'inset-x-4' : long ? 'right-4 left-15.5' : 'right-3.5 left-14.5'}`}>
        {!free && notes.map(({ midi, from, to }, i) => (
          <span
            key={i}
            ref={(el) => { boxes.current[i] = el; }}
            style={{ left: `${from * 100}%`, width: width(from, to), top: `${heightOf(midi, scale)}%`, height: `${height}%` }}
            className={`absolute flex -translate-y-1/2 items-center data-current:border-3 ${long ? 'rounded-2xl px-2' : 'rounded-[0.625rem]'} ${!long && arrow?.on === i ? 'border-3 border-ink' : `border-accent-strong ${!long && sounding === i ? 'border-3' : 'border-2'}`} ${sounding !== null && i <= sounding ? 'bg-accent' : 'bg-accent-soft'}`}
          >
            {long && (
              <>
                {sounding === null && (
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
        {/* The voice keeps clear of the ends of its note, and its width however the box is stretched. */}
        {notes.map(({ from, to }, i) => (
          <span key={i} style={{ left: `${from * 100}%`, width: width(from, to) }} className="absolute inset-y-0">
            <span className={`absolute inset-y-0 ${long ? 'inset-x-2' : 'inset-x-[3px]'}`}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                <path ref={(el) => { paths.current[i] = el; }} fill="none" vectorEffect="non-scaling-stroke" className={`stroke-secondary ${long ? '[stroke-width:5]' : '[stroke-width:4]'} ${faint ? 'opacity-40' : ''}`} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span ref={(el) => { dots.current[i] = el; }} hidden className={`absolute -translate-1/2 rounded-full border-2 border-surface bg-secondary ${long ? 'size-5.5' : 'size-4.5'}`} />
              {arrow?.on === i && (
                <span
                  style={{ left: arrow.beside ? undefined : `${Math.min(97, arrow.x)}%`, top: `${arrow.y}%` }}
                  className={`absolute ${long ? 'text-[2rem]' : 'text-[2.5rem]'} ${arrow.beside ? `-translate-y-1/2 ${arrow.beside === 'left' ? 'right-full mr-1' : 'left-full ml-1'}` : `-translate-x-1/2 ${long ? (arrow.up ? 'mt-5' : '-mt-13') : arrow.up ? 'mt-2' : '-mt-12'}`}`}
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
