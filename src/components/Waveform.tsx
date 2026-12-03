const BARS = [0.55, 0.85, 1, 0.7, 0.9, 0.6, 0.8];

/** Barre animate che indicano un suono in riproduzione. */
export default function Waveform() {
  return (
    <span aria-hidden="true" className="flex h-9 items-center gap-1 lg:h-12 lg:gap-1.5">
      {BARS.map((h, i) => (
        <span
          key={i}
          className="w-1 origin-center lg:w-1.5 rounded-full bg-current motion-safe:animate-bar"
          style={{ height: `${h * 100}%`, animationDelay: `${i * 0.11}s` }}
        />
      ))}
    </span>
  );
}
