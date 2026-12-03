import type { Timbre } from '../storage';

export interface Envelope {
  attack: number;
  decay: number;
  /** Livello di sustain relativo al picco (0–1). */
  sustain: number;
  release: number;
}

/** Envelope ADSR brevi, in secondi. */
export const ENVELOPES: Record<Timbre, Envelope> = {
  sine: { attack: 0.015, decay: 0.12, sustain: 0.7, release: 0.12 },
  triangle: { attack: 0.012, decay: 0.12, sustain: 0.65, release: 0.12 },
  piano: { attack: 0.005, decay: 0.35, sustain: 0.25, release: 0.18 },
};

export interface Harmonic {
  /** Moltiplicatore della fondamentale. */
  ratio: number;
  gain: number;
}

/** Pseudo-pianoforte: fondamentale + armoniche decrescenti. */
export const PIANO_PARTIALS: readonly Harmonic[] = [
  { ratio: 1, gain: 1 },
  { ratio: 2, gain: 0.45 },
  { ratio: 3, gain: 0.22 },
  { ratio: 4, gain: 0.12 },
  { ratio: 5, gain: 0.06 },
  { ratio: 6, gain: 0.03 },
];

/** Somma dei guadagni, usata per normalizzare il volume tra timbri. */
export function partialsGainSum(partials: readonly Harmonic[]): number {
  return partials.reduce((sum, p) => sum + p.gain, 0);
}
