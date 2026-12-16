/**
 * Synthetic piano model (no audio samples).
 *
 * Every note is a sum of sine partials with:
 * - stiff-string inharmonicity: f_n = n · f0 · √((1 + B·n²) / (1 + B)), with B growing towards the treble
 *   (the fundamental stays exactly f0);
 * - a spectrum that depends on register and dynamics (richer bass, purer treble), with the spectral "hole"
 *   caused by the hammer's strike point (≈ 1/8 of the string) and a soft cut above ~2.5 kHz;
 * - a per-partial decay in two stages (fast prompt sound + slow aftersound), longer in the bass
 *   and faster for the upper partials, so the timbre darkens over time;
 * - slight beating between unison strings on the first partials (slightly detuned choirs);
 * - inharmonicity capped in the treble, so a note never sounds like a bell;
 * - a short band-pass-filtered noise burst for the hammer knock.
 * With many notes sounding together, each note gets fewer than `MAX_PIANO_PARTIALS` partials (`partialBudget` in
 * `envelope.ts`), to keep the load low on mobile.
 *
 * These functions are pure: the audio engine (`engine.ts`) turns them into Web Audio nodes.
 */

export const PIANO_LOWEST_MIDI = 21; // A0
export const PIANO_HIGHEST_MIDI = 108; // C8

/** Hammer strike point, as a fraction of the string length. */
const STRIKE_POSITION = 1 / 8;
/** Frequency above which partials add no realism but cost oscillators. */
const MAX_PARTIAL_FREQUENCY = 6000;
/**
 * Soft spectral cut (hammer felt and soundboard): above this frequency the partials are attenuated by
 * 12 dB/octave. Avoids shrill treble and a metallic timbre.
 */
const SPECTRAL_ROLLOFF_HZ = 2500;
/** Maximum inharmonicity: beyond it, the out-of-tune partials make the note sound like a bell. */
const MAX_INHARMONICITY = 2.5e-3;
/** Upper limit of partials per note (mobile performance). */
export const MAX_PIANO_PARTIALS = 10;
/** Number of low partials that get a second, slightly detuned string. */
const DETUNED_PARTIALS = 2;

export interface PianoPartial {
  /** Hz. */
  frequency: number;
  /** Initial gain, normalised: the sum over all partials is 1. */
  gain: number;
  /** Time constant (s) of the fast initial stage. */
  promptDecay: number;
  /** Level (relative to `gain`) at which the fast stage ends. */
  aftersoundLevel: number;
  /** Time constant (s) of the slow tail. */
  sustainDecay: number;
  /** If > 0, the partial sounds on two strings detuned by ± this many cents. */
  unisonDetuneCents: number;
}

export interface HammerNoise {
  /** Centre frequency (Hz) of the band-pass filter of the hammer knock. */
  frequency: number;
  q: number;
  /** Gain relative to the note's peak. */
  gain: number;
  /** Time constant (s) of the knock's decay. */
  decay: number;
}

export interface PianoVoiceSpec {
  partials: PianoPartial[];
  /**
   * Overall level (0–1) applied to the partials: compensates for the ear's sensitivity, higher in the
   * mid-high register, so high notes do not sound louder or more piercing.
   */
  level: number;
  hammer: HammerNoise;
  /** Duration (s) of the damping when the key is released. */
  release: number;
}

export interface PianoOptions {
  sampleRate: number;
  /** Strike dynamics, 0–1 (affects brightness, not volume). */
  velocity?: number;
  /** Partial limit, to reduce the load with many voices. */
  maxPartials?: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Position in the register: 0 = A0, 1 = C8. */
export function registerPosition(midi: number): number {
  return clamp((midi - PIANO_LOWEST_MIDI) / (PIANO_HIGHEST_MIDI - PIANO_LOWEST_MIDI), 0, 1);
}

/**
 * Inharmonicity coefficient B. Lower than a real piano's in the treble: there the upper partials of a real
 * piano are weak and very short, while with pure sines full inharmonicity sounds metallic.
 */
export function inharmonicity(midi: number): number {
  // ≈ 5e-5 at A0, ≈ 4e-4 at middle C, capped at 2.5e-3 in the treble
  const b = 5e-5 * 2 ** ((clamp(midi, PIANO_LOWEST_MIDI, PIANO_HIGHEST_MIDI) - PIANO_LOWEST_MIDI) / 13);
  return Math.min(b, MAX_INHARMONICITY);
}

/**
 * Frequency of partial n (1 = fundamental) of a stiff string.
 * Normalised so that the fundamental stays exactly in tune: only the upper partials spread out.
 */
export function partialFrequency(fundamental: number, n: number, b: number): number {
  return n * fundamental * Math.sqrt((1 + b * n * n) / (1 + b));
}

/** Time constant (s) of the fundamental's tail: long in the bass, short in the treble. */
export function fundamentalDecay(midi: number): number {
  // middle C ≈ 1.5 s (−60 dB in ~10 s), C8 ≈ 0.35 s
  return 4.5 * 2 ** (-(clamp(midi, PIANO_LOWEST_MIDI, PIANO_HIGHEST_MIDI) - PIANO_LOWEST_MIDI) / 24);
}

/** Damping time of the dampers on release. */
export function releaseTime(midi: number): number {
  return 0.32 - 0.2 * registerPosition(midi);
}

/** Describes a piano note: partials, hammer knock and release. */
export function pianoVoice(midi: number, fundamental: number, options: PianoOptions): PianoVoiceSpec {
  const velocity = clamp(options.velocity ?? 0.7, 0, 1);
  const pos = registerPosition(midi);
  const b = inharmonicity(midi);
  const nyquistLimit = options.sampleRate * 0.45;
  const maxFrequency = Math.min(MAX_PARTIAL_FREQUENCY, nyquistLimit);
  const maxPartials = clamp(Math.floor(options.maxPartials ?? MAX_PIANO_PARTIALS), 1, MAX_PIANO_PARTIALS);
  const tau1 = fundamentalDecay(midi);

  // Spectral slope: gentler (brighter) with strong strikes and in the bass, steeper in the treble.
  const rolloff = 1.3 + 1.5 * pos - 0.4 * velocity;

  const raw: PianoPartial[] = [];
  for (let n = 1; n <= maxPartials; n++) {
    const frequency = partialFrequency(fundamental, n, b);
    if (frequency >= maxFrequency) break;

    let gain = 1 / n ** rolloff;
    // Spectral hole near the harmonics that are multiples of 1/STRIKE_POSITION (8th, 16th...).
    gain *= 0.15 + 0.85 * Math.abs(Math.sin(Math.PI * n * STRIKE_POSITION)) ** 0.6;
    // The soundboard radiates very low frequencies poorly: in the bass the fundamental is weaker.
    if (frequency < 110) gain *= (frequency / 110) ** 0.8;
    // Soft cut of the high frequencies (leaves the fundamental alone, as it defines the pitch).
    if (n > 1) gain /= 1 + (frequency / SPECTRAL_ROLLOFF_HZ) ** 2;

    // Upper partials die out quickly, even more so in the treble.
    const partialDamping = (n - 1) * (1 + pos);
    const promptDecay = (0.35 * tau1) / (1 + 0.6 * partialDamping);
    const sustainDecay = (tau1 * (1.6 + 0.6 * (1 - pos))) / (1 + 0.5 * partialDamping);
    raw.push({
      frequency,
      gain,
      promptDecay,
      aftersoundLevel: 0.35 - 0.1 * pos,
      sustainDecay,
      // Narrower choirs in the treble; the single string of the deep bass does not beat.
      unisonDetuneCents: n <= DETUNED_PARTIALS && midi >= 32 ? 0.7 - 0.5 * pos : 0,
    });
  }

  const total = raw.reduce((sum, p) => sum + p.gain, 0) || 1;
  const partials = raw.map((p) => ({ ...p, gain: p.gain / total }));

  const hammer: HammerNoise = {
    // dull felt knock: low-mid band, no high hiss
    frequency: clamp(fundamental * 3, 500, 2200),
    q: 0.8,
    gain: (0.02 + 0.045 * velocity) * (1 - 0.4 * pos),
    decay: 0.012 + 0.012 * (1 - pos),
  };

  return { partials, level: 0.85 - 0.3 * pos, hammer, release: releaseTime(midi) };
}

/** Number of oscillators a note needs (to estimate the load). */
export function oscillatorCount(spec: PianoVoiceSpec): number {
  return spec.partials.reduce((sum, p) => sum + (p.unisonDetuneCents > 0 ? 2 : 1), 0);
}
