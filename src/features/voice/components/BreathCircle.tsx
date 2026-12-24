/** A circle that grows with the breath in and shrinks with the breath out, over the seconds counted. Where motion is reduced it stays still. */
export default function BreathCircle({ label, breath }: {
  /** What the picture says, in words. */
  label: string;
  /** Null at rest. */
  breath: { out: boolean; ms: number; count: number } | null;
}) {
  return (
    <div role="img" aria-label={label} className="absolute inset-x-[10%] top-[6%] bottom-[14%] grid place-items-center short-landscape:top-[7%] short-landscape:bottom-[17%]">
      <svg viewBox="0 0 282 282" className="absolute size-full overflow-visible fill-none" strokeWidth="2">
        <circle cx="141" cy="141" r="140" className="stroke-line" strokeDasharray="6 7" />
        <circle
          cx="141" cy="141" r="140"
          // A new breath starts the movement again.
          key={breath ? String(breath.out) : 'rest'}
          style={breath ? { animationDuration: `${breath.ms}ms` } : undefined}
          vectorEffect="non-scaling-stroke"
          className={`origin-center fill-accent-soft stroke-accent-strong ${breath ? `motion-safe:animate-breath motion-reduce:scale-71 ${breath.out ? '[animation-direction:reverse]' : ''}` : 'scale-71'}`}
        />
      </svg>
      {breath && <span className="relative text-[3.5rem] leading-none font-extrabold text-accent-text tabular-nums">{breath.count}</span>}
    </div>
  );
}
