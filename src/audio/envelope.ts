import type { Timbre } from '../logic/settings';

export interface Envelope {
  attack: number;
  decay: number;
  /** Sustain level relative to the peak (0–1). */
  sustain: number;
  release: number;
}

/**
 * Short ADSR envelopes, in seconds. For the piano only the attack applies:
 * decay (per partial) and release depend on the register and live in `piano.ts`.
 */
export const ENVELOPES: Record<Timbre, Envelope> = {
  sine: { attack: 0.015, decay: 0.12, sustain: 0.7, release: 0.12 },
  triangle: { attack: 0.012, decay: 0.12, sustain: 0.65, release: 0.12 },
  piano: { attack: 0.004, decay: 0, sustain: 1, release: 0.18 },
};
