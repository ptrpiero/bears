import { buildLayout, stripRange } from '../../../core/music/logic/piano';

/** Listening outlines the current pair. Singing adds the voice dot and a static target at rest. */
export default function PianoStrip({ start, target, sung, lit, label, className }: {
  start: number;
  target?: number;
  sung?: number;
  lit: readonly number[];
  label?: string;
  className: string;
}) {
  const sungKey = sung === undefined ? undefined : Math.round(sung);
  const [first, last] = stripRange([start, target, sungKey].filter((n) => n !== undefined));
  const { whites, blacks } = buildLayout(first, last);
  const blackWidth = (0.62 / whites.length) * 100;

  const marks = (midi: number, black: boolean) => midi === sungKey && (
    <span
      aria-hidden="true"
      className={`absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 border-zinc-900 bg-secondary ${black ? 'size-3.5' : 'size-4'}`}
    />
  );

  const fill = (midi: number, black: boolean): string => {
    const transition = 'motion-safe:transition-colors motion-safe:duration-100';
    if (lit.includes(midi) || (sungKey !== undefined && !lit.length && midi === target)) {
      return `${transition} bg-accent-key`;
    }
    const outline = midi === start || midi === target ? 'ring-3 ring-inset ring-accent-key' : '';
    return `${transition} ${black ? 'bg-zinc-900' : 'bg-white'} ${outline}`;
  };

  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`w-full overflow-hidden rounded-b-xl rounded-t-md border border-line bg-line ${className}`}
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
