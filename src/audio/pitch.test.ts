import { describe, expect, it } from 'vitest';
import { midiToFrequency } from './midi';
import { ANALYSIS_BUFFER_SIZE, ANALYSIS_RATE, detectPitch, rms } from './pitch';

const SAMPLE_RATES = [44100, 48000];

/** Onda con armoniche decrescenti, simile a una voce; `noise` in 0–1 dell'ampiezza. */
function voice(frequency: number, sampleRate: number, partials = 5, noise = 0, size = ANALYSIS_BUFFER_SIZE) {
  const buffer = new Float32Array(size);
  let seed = 12345;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };
  for (let i = 0; i < size; i++) {
    let v = 0;
    for (let k = 1; k <= partials; k++) v += Math.sin((2 * Math.PI * frequency * k * i) / sampleRate) / k;
    buffer[i] = 0.3 * v + noise * rand();
  }
  return buffer;
}

function centsOff(measured: number, expected: number): number {
  return 1200 * Math.log2(measured / expected);
}

describe('detectPitch', () => {
  it('riconosce sinusoidi e voci sintetiche su tutta l’estensione del coro', () => {
    for (const sampleRate of SAMPLE_RATES) {
      for (const midi of [40, 48, 55, 60, 67, 72, 79]) {
        const f = midiToFrequency(midi);
        for (const partials of [1, 5]) {
          const result = detectPitch(voice(f, sampleRate, partials), sampleRate);
          expect(result, `midi ${midi} @${sampleRate}`).not.toBeNull();
          expect(Math.abs(centsOff(result!.frequency, f)), `midi ${midi} @${sampleRate}`).toBeLessThan(5);
          expect(result!.clarity).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('distingue una differenza di 20 cent', () => {
    const f = midiToFrequency(64) * 2 ** (20 / 1200);
    const result = detectPitch(voice(f, 44100), 44100);
    expect(centsOff(result!.frequency, midiToFrequency(64))).toBeGreaterThan(15);
    expect(centsOff(result!.frequency, midiToFrequency(64))).toBeLessThan(25);
  });

  it('regge un po’ di rumore', () => {
    const f = midiToFrequency(57);
    const result = detectPitch(voice(f, 44100, 4, 0.15), 44100);
    expect(result).not.toBeNull();
    expect(Math.abs(centsOff(result!.frequency, f))).toBeLessThan(10);
  });

  it('restituisce null per silenzio e rumore', () => {
    expect(detectPitch(new Float32Array(ANALYSIS_BUFFER_SIZE), 44100)).toBeNull();
    const noise = new Float32Array(ANALYSIS_BUFFER_SIZE);
    let seed = 7;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noise[i] = (seed / 4294967296 - 0.5) * 0.6;
    }
    expect(detectPitch(noise, 44100)).toBeNull();
  });

  it('restituisce null se il buffer è troppo corto per la frequenza minima', () => {
    expect(detectPitch(voice(220, 44100, 1, 0, 512), 44100)).toBeNull();
  });
});

/**
 * Plain YIN as first implemented: the whole difference function, then the search for the first
 * dip. The reference for the early exit and the decimated search.
 */
function fullYin(buffer: Float32Array, sampleRate: number) {
  const threshold = 0.15;
  if (rms(buffer) < 0.01) return null;
  const tauMin = Math.max(2, Math.floor(sampleRate / 1200));
  const tauMax = Math.floor(sampleRate / 70);
  const window = buffer.length - tauMax;
  if (window < tauMax) return null;
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let d = 0;
    for (let j = 0; j < window; j++) d += ((buffer[j] as number) - (buffer[j + tau] as number)) ** 2;
    running += d;
    cmnd[tau] = running === 0 ? 1 : (d * tau) / running;
  }
  let tauEstimate = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if ((cmnd[tau] as number) < threshold) {
      while (tau + 1 < tauMax && (cmnd[tau + 1] as number) < (cmnd[tau] as number)) tau++;
      tauEstimate = tau;
      break;
    }
  }
  if (tauEstimate === -1) return null;
  const x0 = cmnd[tauEstimate - 1] as number;
  const x1 = cmnd[tauEstimate] as number;
  const x2 = cmnd[tauEstimate + 1] as number;
  const denom = x0 - 2 * x1 + x2;
  const shift = denom === 0 ? 0 : (x0 - x2) / (2 * denom);
  return { frequency: sampleRate / (tauEstimate + Math.max(-1, Math.min(1, shift))), clarity: Math.max(0, Math.min(1, 1 - x1)) };
}

/** Pitches across the whole range of the detector, off the semitone grid. */
const RANGE_MIDI = Array.from({ length: 50 }, (_, i) => 38 + i * 0.97);

describe('detectPitch: early exit and decimation', () => {
  it('at or below twice ANALYSIS_RATE (no decimation) the early exit gives exactly the full YIN result', () => {
    const sampleRate = 22050;
    expect(Math.floor(sampleRate / ANALYSIS_RATE)).toBe(1);
    for (const midi of RANGE_MIDI) {
      for (const [partials, noise] of [[1, 0], [5, 0], [10, 0], [4, 0.15]] as const) {
        const buffer = voice(midiToFrequency(midi), sampleRate, partials, noise);
        expect(detectPitch(buffer, sampleRate), `midi ${midi}, ${partials} partials`).toEqual(fullYin(buffer, sampleRate));
      }
    }
  });

  it('decimated, the frequency stays within 2 cents of the full YIN result', () => {
    for (const sampleRate of SAMPLE_RATES) {
      for (const midi of RANGE_MIDI) {
        for (const partials of [1, 5, 10]) {
          const buffer = voice(midiToFrequency(midi), sampleRate, partials);
          const full = fullYin(buffer, sampleRate);
          const fast = detectPitch(buffer, sampleRate);
          expect(full, `midi ${midi} @${sampleRate}`).not.toBeNull();
          expect(fast, `midi ${midi} @${sampleRate}`).not.toBeNull();
          expect(Math.abs(centsOff(fast!.frequency, full!.frequency)), `midi ${midi} @${sampleRate}`).toBeLessThan(2);
          expect(fast!.clarity, `midi ${midi} @${sampleRate}`).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('decimated, silence and noise still give null', () => {
    for (const sampleRate of SAMPLE_RATES) {
      expect(detectPitch(new Float32Array(ANALYSIS_BUFFER_SIZE), sampleRate)).toBeNull();
      const noise = new Float32Array(ANALYSIS_BUFFER_SIZE);
      let seed = 99;
      for (let i = 0; i < noise.length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        noise[i] = (seed / 4294967296 - 0.5) * 0.6;
      }
      expect(detectPitch(noise, sampleRate)).toBeNull();
    }
  });
});
