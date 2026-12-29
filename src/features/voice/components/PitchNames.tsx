import { Fragment } from 'react';
import { heightOf, type Scale } from '../logic/display';

export interface PitchName {
  midi: number;
  name: string;
  /** Smaller, under the name: the pitch of a degree. */
  note?: string;
}

/** The names of the pitches at the left edge of a picture, each on its line; one `long` note has no line. */
export default function PitchNames({ names, scale, long = false }: { names: readonly PitchName[]; scale: Scale; long?: boolean }) {
  return names.map(({ midi, name, note }) => (
    <Fragment key={midi}>
      {!long && <span style={{ top: `${heightOf(midi, scale)}%` }} className="absolute right-2 left-12 h-[1.5px] -translate-y-1/2 bg-line" />}
      <span style={{ top: `${heightOf(midi, scale)}%` }} className={`absolute left-0 -translate-y-1/2 text-center text-xl leading-none font-extrabold ${long ? 'w-15.5 short-landscape:text-lg' : 'w-13'}`}>
        {name}
        {note && <span className="absolute inset-x-0 top-full mt-1.5 text-sm leading-none font-bold text-muted">{note}</span>}
      </span>
    </Fragment>
  ));
}
