import { describe, expect, it } from 'vitest';
import { midiToFrequency } from './midi';
import { ANALYSIS_BUFFER_SIZE, detectPitch } from './pitch';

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
