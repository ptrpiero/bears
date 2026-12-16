/**
 * Monophonic pitch detection with the YIN algorithm
 * (de Cheveigné & Kawahara, 2002), suited to the singing voice.
 */

export interface PitchResult {
  /** Fundamental frequency in Hz. */
  frequency: number;
  /** 0–1: reliability of the estimate (1 = perfectly periodic). */
  clarity: number;
}

export interface PitchOptions {
  minFrequency?: number;
  maxFrequency?: number;
  /** YIN threshold on the normalised difference (lower = stricter). */
  threshold?: number;
  /** Below this RMS the signal counts as silence. */
  minRms?: number;
}

const DEFAULTS = {
  minFrequency: 70,
  maxFrequency: 1200,
  threshold: 0.15,
  minRms: 0.01,
} as const;

/** Ideal integration window: with tauMax ≈ 690 a buffer of at least ~2750 samples is needed. */
export const ANALYSIS_BUFFER_SIZE = 4096;

/**
 * The voice stays below ~1.2 kHz, so the lag search runs on a copy of the buffer decimated by an
 * integer factor to about this rate (44.1 kHz → 22.05 kHz, 48 kHz → 16 kHz); the period is then
 * refined at the full rate, so precision is unchanged.
 */
export const ANALYSIS_RATE = 16000;

export function rms(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) sum += (buffer[i] as number) ** 2;
  return Math.sqrt(sum / buffer.length);
}

/** Squared difference between the signal and itself shifted by `tau`, over `window` samples. */
function difference(buffer: Float32Array, tau: number, window: number): number {
  let d = 0;
  for (let j = 0; j < window; j++) {
    const diff = (buffer[j] as number) - (buffer[j + tau] as number);
    d += diff * diff;
  }
  return d;
}

/** Vertex offset (−1…1) of the parabola through three equally spaced points. */
function parabolicShift(x0: number, x1: number, x2: number): number {
  const denom = x0 - 2 * x1 + x2;
  return denom === 0 ? 0 : Math.max(-1, Math.min(1, (x0 - x2) / (2 * denom)));
}

/**
 * YIN steps 1–4: the first dip of the cumulative mean normalised difference below the threshold,
 * refined by parabolic interpolation. The difference function is computed one lag at a time and
 * the search stops at the bottom of that dip, so the lags past it are never computed.
 */
function firstDip(
  buffer: Float32Array,
  sampleRate: number,
  minFrequency: number,
  maxFrequency: number,
  threshold: number,
): { tau: number; clarity: number } | null {
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const tauMax = Math.floor(sampleRate / minFrequency);
  const window = buffer.length - tauMax;
  if (window < tauMax) return null; // buffer too short for the requested minimum frequency

  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  let tauEstimate = -1;
  for (let tau = 1; tau <= tauMax; tau++) {
    const d = difference(buffer, tau, window);
    running += d;
    cmnd[tau] = running === 0 ? 1 : (d * tau) / running;
    if (tauEstimate === -1) {
      // First lag below the threshold...
      if (tau >= tauMin && tau < tauMax && (cmnd[tau] as number) < threshold) tauEstimate = tau;
    } else if (tau < tauMax && (cmnd[tau] as number) < (cmnd[tauEstimate] as number)) {
      // ...followed down to the bottom of its dip.
      tauEstimate = tau;
    } else {
      // cmnd[tau] is the right neighbour of the minimum: nothing more is needed.
      break;
    }
  }
  if (tauEstimate === -1) return null;

  const x1 = cmnd[tauEstimate] as number;
  const shift = parabolicShift(cmnd[tauEstimate - 1] as number, x1, cmnd[tauEstimate + 1] as number);
  return { tau: tauEstimate + shift, clarity: Math.max(0, Math.min(1, 1 - x1)) };
}

/** Averages each run of `factor` samples (a box filter against aliasing, then decimation). */
function decimate(buffer: Float32Array, factor: number): Float32Array {
  const out = new Float32Array(Math.floor(buffer.length / factor));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let k = 0; k < factor; k++) sum += buffer[i * factor + k] as number;
    out[i] = sum / factor;
  }
  return out;
}

/**
 * Estimates the fundamental frequency. Returns null if the signal is silent or not periodic
 * enough (noise, consonants, breath).
 */
export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  options: PitchOptions = {},
): PitchResult | null {
  const { minFrequency, maxFrequency, threshold, minRms } = { ...DEFAULTS, ...options };
  if (rms(buffer) < minRms) return null;

  const tauMax = Math.floor(sampleRate / minFrequency);
  const window = buffer.length - tauMax;
  if (window < tauMax) return null;

  const factor = Math.max(1, Math.floor(sampleRate / ANALYSIS_RATE));
  if (factor === 1) {
    const found = firstDip(buffer, sampleRate, minFrequency, maxFrequency, threshold);
    return found && { frequency: sampleRate / found.tau, clarity: found.clarity };
  }

  const coarse = firstDip(decimate(buffer, factor), sampleRate / factor, minFrequency, maxFrequency, threshold);
  if (!coarse) return null;

  // Full rate: from the coarse period, walk down the raw difference function to its minimum.
  const lo = 2;
  const hi = tauMax - 1;
  const cache = new Map<number, number>();
  const d = (tau: number): number => {
    let value = cache.get(tau);
    if (value === undefined) {
      value = difference(buffer, tau, window);
      cache.set(tau, value);
    }
    return value;
  };
  let tau = Math.max(lo, Math.min(hi, Math.round(coarse.tau * factor)));
  let here = d(tau);
  for (;;) {
    const left = tau > lo ? d(tau - 1) : Number.POSITIVE_INFINITY;
    const right = tau < hi ? d(tau + 1) : Number.POSITIVE_INFINITY;
    if (left < here && left <= right) {
      tau -= 1;
      here = left;
    } else if (right < here) {
      tau += 1;
      here = right;
    } else {
      break;
    }
  }
  const shift = tau > lo && tau < hi ? parabolicShift(d(tau - 1), here, d(tau + 1)) : 0;
  return { frequency: sampleRate / (tau + shift), clarity: coarse.clarity };
}
