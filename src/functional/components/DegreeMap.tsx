import { degreeSymbol, type DegreeId } from '../logic/degrees';
import { SLOTS, TOP_DEGREES } from './degreeSlots';

/**
 * The sing exercise's picture of the key: the slots of `DegreeRow` (the same places, a second row for the flat degrees
 * of the minor levels), compact and without buttons, since nothing is answered by tapping. The level's degrees show
 * their numerals, the others are empty slots; the degree to sing is filled in `accent` (the target, as the target key
 * of the interval result strip). While the resolution sounds, the key of each step lights as in `DegreeRow`
 * (`accent-soft`, the target gets a ring), set by the playback's timers only. `aria-hidden`: the heading names the
 * degree, and the lit steps are not announced (designer §7.3).
 */
export default function DegreeMap({ degrees, target, sounding }: { degrees: readonly DegreeId[]; target: DegreeId; sounding: DegreeId | null }) {
  const twoRows = degrees.some((d) => TOP_DEGREES.includes(d));
  return (
    <div aria-hidden="true" className={`grid grid-cols-14 gap-1 sm:gap-1.5 ${twoRows ? 'grid-rows-[2.25rem_2.75rem] lg:grid-rows-[3rem_3.5rem] short-landscape:grid-rows-[1.75rem_2.25rem]' : ''}`}>
      {SLOTS.filter(({ top }) => twoRows || !top).map(({ degree, column, top }) => {
        const inLevel = degrees.includes(degree);
        const lit = degree === sounding;
        const fill =
          degree === target
            ? `border-accent-strong bg-accent text-accent-ink ${lit ? 'ring-2 ring-accent-strong ring-offset-2 ring-offset-bg' : ''}`
            : lit
              ? 'border-accent-strong bg-accent-soft text-accent-text'
              : inLevel
                ? `border-line text-muted ${top ? 'bg-surface-2' : 'bg-surface'}`
                : 'border-dashed border-line';
        return (
          <span
            key={degree}
            style={{ gridColumn: `${column} / span 2`, gridRow: twoRows ? (top ? 1 : 2) : 1 }}
            className={`flex items-center justify-center rounded-xl border-2 font-display text-xl font-bold motion-safe:transition-colors lg:text-2xl short-landscape:text-lg ${twoRows ? '' : 'h-12 lg:h-16 short-landscape:h-10'} ${fill}`}
          >
            {inLevel ? degreeSymbol(degree) : <span className={`size-1.5 rounded-full ${lit ? 'bg-accent-strong' : 'bg-line'}`} />}
          </span>
        );
      })}
    </div>
  );
}
