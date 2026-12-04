import type { Timbre } from '../storage';

export interface Envelope {
  attack: number;
  decay: number;
  /** Livello di sustain relativo al picco (0–1). */
  sustain: number;
  release: number;
}

/**
 * Envelope ADSR brevi, in secondi. Per il pianoforte vale solo l'attacco:
 * decadimento (per parziale) e rilascio dipendono dal registro e sono in `piano.ts`.
 */
export const ENVELOPES: Record<Timbre, Envelope> = {
  sine: { attack: 0.015, decay: 0.12, sustain: 0.7, release: 0.12 },
  triangle: { attack: 0.012, decay: 0.12, sustain: 0.65, release: 0.12 },
  piano: { attack: 0.004, decay: 0, sustain: 1, release: 0.18 },
};
