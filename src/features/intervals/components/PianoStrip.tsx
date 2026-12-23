import { useI18n } from '../../../core/i18n';
import { buildLayout, stripRange } from '../../../core/music/logic/piano';

/** With more white keys than this a name no longer fits on each: only the start and the target keep theirs. */
const NAMED_WHITES = 10;

/**
 * A stretch of keyboard with the notes of a round: a dot on the start, the target filled in accent, the voice as an amber
 * dot on the upper edge, exactly where it was. What sounds is ringed.
 */
export default function PianoStrip({ start, target, sung, also = [], lit, label, boxed = false, className }: {
  start: number;
  target?: number;
  /** Where the voice was, also between two keys. */
  sung?: number;
  /** Other notes that must be in view. */
  also?: readonly number[];
  lit: readonly number[];
  label?: string;
  /** On its own, not across a card: rounded, with a line all around. */
  boxed?: boolean;
  className: string;
}) {
  const { noteName } = useI18n();
  const [first, last] = stripRange([start, target, sung, ...also].filter((n) => n !== undefined));
  const { whites, blacks } = buildLayout(first, last);
  const blackWidth = (0.6 / whites.length) * 100;
  const center = (midi: number) => {
    const white = whites.findIndex((key) => key.midi === midi);
    return white >= 0 ? (white + 0.5) / whites.length : (blacks.find((key) => key.midi === midi)?.center ?? 0);
  };
  const between = (midi: number) => {
    const low = Math.floor(midi);
    return midi === low ? center(low) : center(low) + (midi - low) * (center(low + 1) - center(low));
  };
  const fill = (midi: number, black: boolean): string =>
    `motion-safe:transition-colors motion-safe:duration-100 ${midi === target || (lit.includes(midi) && midi !== start) ? 'bg-accent-key' : black ? 'bg-zinc-900' : 'bg-white'} ${
      lit.includes(midi) ? `ring-4 ring-inset ${midi === start && midi !== target ? 'ring-accent-key' : 'ring-zinc-900/70'}` : ''
    }`;

  return (
    <div role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`relative w-full ${className}`}>
      <div className={`relative h-full overflow-hidden border-line bg-line ${boxed ? 'rounded-[1.125rem] border' : 'border-y'}`}>
        <div className="flex h-full gap-px">
          {whites.map(({ midi }) => (
            <span key={midi} className={`relative flex flex-1 flex-col items-center justify-end gap-1.5 pb-1.5 text-[0.8125rem] leading-none whitespace-nowrap text-zinc-900 ${fill(midi, false)}`}>
              {midi === start && <span className="size-3 rounded-full bg-zinc-900" />}
              {(whites.length <= NAMED_WHITES || midi === start || midi === target) && <span aria-hidden="true">{noteName(midi)}</span>}
            </span>
          ))}
        </div>
        {blacks.map(({ midi, center: x }) => (
          <span
            key={midi}
            className={`absolute top-0 flex h-[58%] items-end justify-center rounded-b-lg pb-2 ${midi === target ? 'border border-t-0 border-zinc-900' : ''} ${fill(midi, true)}`}
            style={{ left: `${x * 100 - blackWidth / 2}%`, width: `${blackWidth}%` }}
          >
            {midi === start && <span className={`size-3 rounded-full ${midi === target ? 'bg-zinc-900' : 'bg-white'}`} />}
          </span>
        ))}
      </div>
      {sung !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -top-2.5 size-5.5 -translate-x-1/2 rounded-full border-2 border-surface bg-secondary shadow-card"
          style={{ left: `${between(sung) * 100}%` }}
        />
      )}
    </div>
  );
}
