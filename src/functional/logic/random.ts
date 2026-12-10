/**
 * Randomness of the functional domain: every choice (tonic, cadence, position, degree, register) goes through an
 * injected `Rng`, so unit tests run on a seeded generator (`seededRng` in `src/test/rng.ts`) and the app passes
 * `Math.random`. The interval domain has its own `Rng` type; the functional domain does not import it (decision D18).
 */

/** A source of uniform numbers in [0, 1), like `Math.random`. */
export type Rng = () => number;

/** A uniformly chosen element of a non-empty list. */
export function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list');
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))] as T;
}
