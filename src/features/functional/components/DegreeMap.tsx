import type { DegreeId } from '../../../core/music/logic/degrees';
import { hasAltered } from '../logic/degrees';
import { SLOTS, stairStyle } from './degreeSlots';
import { useDegreeSymbol } from '../../../core/music/components/useDegreeName';

/**
 * The sing exercise's picture of the key: the staircase of `DegreeRow` (the same places, the altered degrees floating
 * over it), small and without buttons, since nothing is answered by tapping. The level's degrees show their numerals, the
 * others are empty slots; the degree to sing is filled in `accent`. A degree that sounds is ringed, set by the playback's
 * timers only. `aria-hidden`: the heading names the degree, and the lit steps are not announced (designer §7.3).
 */
export default function DegreeMap({ degrees, target, sounding, large = false }: { degrees: readonly DegreeId[]; target: DegreeId; sounding: DegreeId | null; large?: boolean }) {
  const symbol = useDegreeSymbol();
  const altered = hasAltered(degrees);
  return (
    <div
      aria-hidden="true"
      className={`grid w-full max-w-md grid-cols-14 items-end gap-1 ${large ? '[--low:3.5rem] [--step:0.875rem]' : '[--low:2.5rem] [--step:0.5rem]'} sm:gap-1.5 short-portrait:[--low:2.25rem] short-portrait:[--step:0.3rem] short-landscape:[--low:2rem] short-landscape:[--step:0.3rem] lg:[--low:4rem] lg:[--step:1rem]`}
    >
      {SLOTS.filter(({ top }) => altered || !top).map(({ degree, column, top }) => {
        const inLevel = degrees.includes(degree);
        const lit = degree === sounding;
        const fill =
          degree === target
            ? `border-transparent bg-accent text-accent-ink ${lit ? 'ring-3 ring-accent-ink ring-inset' : ''}`
            : lit
              ? 'border-transparent bg-accent-soft text-accent-text ring-3 ring-accent-strong ring-inset'
              : inLevel
                ? 'border-line bg-surface text-muted'
                : 'border-dashed border-line';
        return (
          <span key={degree} style={stairStyle({ column, top }, 2)} className={`flex items-center justify-center rounded-xl border text-lg font-extrabold tracking-tight motion-safe:transition-colors lg:text-2xl ${fill}`}>
            {inLevel ? symbol(degree) : <span className={`size-1.5 rounded-full ${lit ? 'bg-accent-strong' : 'bg-line'}`} />}
          </span>
        );
      })}
    </div>
  );
}
