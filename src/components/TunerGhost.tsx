/**
 * At rest the chart plays a sample voice (viewBox 0–100, y down): it starts flat, slides into the
 * band with a little vibrato and settles on the note, ending where the live voice dot will be.
 */
const GHOST_PATH =
  'M0 82 L1.9 82.3 L3.9 80.7 L5.8 77 L7.8 72.7 L9.7 69.7 L11.6 68.8 L13.6 69.4 L15.5 69.6 L17.4 68.2 L19.4 65.3 ' +
  'L21.3 62.1 L23.2 60.1 L25.2 59.9 L27.1 60.6 L29.1 60.9 L31 59.9 L32.9 57.6 L34.9 55.2 L36.8 54 L38.8 54.2 ' +
  'L40.7 55.2 L42.6 55.6 L44.6 54.8 L46.5 52.9 L48.4 51.2 L50.4 50.5 L52.3 51.1 L54.2 52.2 L56.2 52.7 L58.1 51.9 ' +
  'L60.1 50.4 L62 49.1 L63.9 48.8 L65.9 49.7 L67.8 50.8 L69.8 51.2 L71.7 50.5 L73.6 49.2 L75.6 48.2 L77.5 48.2 ' +
  'L79.4 49.2 L81.4 50.3 L83.3 50.7 L85.2 50 L87.2 48.7 L89.1 47.9 L91.1 48.2 L93 49.2';
const GHOST_END = { x: 93, y: 49.2 };

export default function TunerGhost() {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible motion-safe:animate-ghost-trail motion-reduce:opacity-40"
      >
        <defs>
          <linearGradient id="tuner-ghost" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: 'var(--secondary)', stopOpacity: 0 }} />
            <stop offset="1" style={{ stopColor: 'var(--secondary)', stopOpacity: 1 }} />
          </linearGradient>
        </defs>
        <path
          d={GHOST_PATH}
          fill="none"
          stroke="url(#tuner-ghost)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary motion-safe:shadow-md motion-safe:shadow-secondary/40 motion-safe:animate-ghost-dot motion-reduce:opacity-40"
        style={{ left: `${GHOST_END.x}%`, top: `${GHOST_END.y}%` }}
      />
    </>
  );
}
