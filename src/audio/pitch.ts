/**
 * Rilevamento dell'altezza monofonica con l'algoritmo YIN
 * (de Cheveigné & Kawahara, 2002), adatto alla voce cantata.
 */

export interface PitchResult {
  /** Frequenza fondamentale in Hz. */
  frequency: number;
  /** 0–1: affidabilità della stima (1 = periodicità perfetta). */
  clarity: number;
}

export interface PitchOptions {
  minFrequency?: number;
  maxFrequency?: number;
  /** Soglia di YIN sulla differenza normalizzata (più bassa = più severa). */
  threshold?: number;
  /** Sotto questo RMS il segnale è considerato silenzio. */
  minRms?: number;
}

const DEFAULTS = {
  minFrequency: 70,
  maxFrequency: 1200,
  threshold: 0.15,
  minRms: 0.01,
} as const;

/** Finestra di integrazione ideale: con tauMax ≈ 690 serve un buffer ≥ ~2750 campioni. */
export const ANALYSIS_BUFFER_SIZE = 4096;

export function rms(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) sum += (buffer[i] as number) ** 2;
  return Math.sqrt(sum / buffer.length);
}

/**
 * Stima la frequenza fondamentale. Restituisce null se il segnale è silenzioso
 * o non abbastanza periodico (rumore, consonanti, respiro).
 */
export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  options: PitchOptions = {},
): PitchResult | null {
  const { minFrequency, maxFrequency, threshold, minRms } = { ...DEFAULTS, ...options };
  if (rms(buffer) < minRms) return null;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const tauMax = Math.floor(sampleRate / minFrequency);
  const window = buffer.length - tauMax;
  if (window < tauMax) return null; // buffer troppo corto per la frequenza minima richiesta

  // 1–2. Funzione di differenza e sua media cumulativa normalizzata.
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let d = 0;
    for (let j = 0; j < window; j++) {
      const diff = (buffer[j] as number) - (buffer[j + tau] as number);
      d += diff * diff;
    }
    running += d;
    cmnd[tau] = running === 0 ? 1 : (d * tau) / running;
  }

  // 3. Primo minimo locale sotto la soglia.
  let tauEstimate = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if ((cmnd[tau] as number) < threshold) {
      while (tau + 1 < tauMax && (cmnd[tau + 1] as number) < (cmnd[tau] as number)) tau++;
      tauEstimate = tau;
      break;
    }
  }
  if (tauEstimate === -1) return null;

  // 4. Interpolazione parabolica attorno al minimo.
  const x0 = cmnd[tauEstimate - 1] as number;
  const x1 = cmnd[tauEstimate] as number;
  const x2 = cmnd[tauEstimate + 1] as number;
  const denom = x0 - 2 * x1 + x2;
  const shift = denom === 0 ? 0 : (x0 - x2) / (2 * denom);
  const refined = tauEstimate + Math.max(-1, Math.min(1, shift));

  return {
    frequency: sampleRate / refined,
    clarity: Math.max(0, Math.min(1, 1 - x1)),
  };
}
