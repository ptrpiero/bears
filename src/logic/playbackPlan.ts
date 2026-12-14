/** One update per key change, grouped for simultaneous notes. Release tails do not hold keys down. */
export function litPlan(notes: readonly { midi: number; at: number; duration: number }[], startsInMs: number) {
  const edges = new Set(notes.flatMap(({ at, duration }) => [at, at + duration]));
  return [...edges].sort((a, b) => a - b).map((time) => ({
    atMs: Math.max(0, Math.ceil(startsInMs + time * 1000)),
    lit: notes.filter(({ at, duration }) => at <= time && time < at + duration).map(({ midi }) => midi),
  }));
}
