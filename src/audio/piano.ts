/**
 * Modello sintetico di pianoforte (senza campioni audio).
 *
 * Ogni nota è una somma di parziali sinusoidali con:
 * - inarmonicità delle corde rigide: f_n = n · f0 · √((1 + B·n²) / (1 + B)), con B che cresce verso gli acuti
 *   (la fondamentale resta esattamente f0);
 * - spettro che dipende da registro e dinamica (bassi più ricchi, acuti più puri), con il "buco" spettrale
 *   dovuto al punto di percussione del martelletto (≈ 1/8 della corda);
 * - decadimento per parziale, in due fasi (suono iniziale rapido + coda lenta), più lungo nei bassi
 *   e più rapido per le parziali alte, così il timbro si scurisce nel tempo;
 * - leggero battimento tra le corde unisone sulle prime parziali (cori leggermente scordati).
 *
 * Le funzioni qui sono pure: il motore audio (`engine.ts`) le traduce in nodi Web Audio.
 */

export const PIANO_LOWEST_MIDI = 21; // A0
export const PIANO_HIGHEST_MIDI = 108; // C8

/** Punto di percussione del martelletto, come frazione della lunghezza della corda. */
const STRIKE_POSITION = 1 / 8;
/** Frequenza oltre la quale le parziali non aggiungono realismo ma costano oscillatori. */
const MAX_PARTIAL_FREQUENCY = 9000;
/** Limite superiore di parziali per nota (prestazioni su mobile). */
export const MAX_PIANO_PARTIALS = 10;
/** Numero di parziali basse che ricevono una seconda corda leggermente scordata. */
const DETUNED_PARTIALS = 3;

export interface PianoPartial {
  /** Hz. */
  frequency: number;
  /** Guadagno iniziale, normalizzato: la somma su tutte le parziali vale 1. */
  gain: number;
  /** Costante di tempo (s) della fase iniziale rapida. */
  promptDecay: number;
  /** Livello (relativo a `gain`) a cui termina la fase rapida. */
  aftersoundLevel: number;
  /** Costante di tempo (s) della coda lenta. */
  sustainDecay: number;
  /** Se > 0, la parziale suona su due corde scordate di ± questo valore in cent. */
  unisonDetuneCents: number;
}

export interface HammerNoise {
  /** Frequenza centrale (Hz) del filtro passa-banda del colpo di martelletto. */
  frequency: number;
  q: number;
  /** Guadagno relativo al picco della nota. */
  gain: number;
  /** Costante di tempo (s) di smorzamento del colpo. */
  decay: number;
}

export interface PianoVoiceSpec {
  partials: PianoPartial[];
  hammer: HammerNoise;
  /** Durata (s) dello smorzamento quando il tasto viene rilasciato. */
  release: number;
}

export interface PianoOptions {
  sampleRate: number;
  /** Dinamica del colpo, 0–1 (influisce sulla brillantezza, non sul volume). */
  velocity?: number;
  /** Limite di parziali, per ridurre il carico con molte voci. */
  maxPartials?: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Posizione nel registro: 0 = A0, 1 = C8. */
export function registerPosition(midi: number): number {
  return clamp((midi - PIANO_LOWEST_MIDI) / (PIANO_HIGHEST_MIDI - PIANO_LOWEST_MIDI), 0, 1);
}

/** Coefficiente di inarmonicità B (ordini di grandezza tipici di un pianoforte a coda). */
export function inharmonicity(midi: number): number {
  // ≈ 1e-4 in A0, ≈ 8e-4 al Do centrale, ≈ 1e-2 in C8
  return 1e-4 * 2 ** ((clamp(midi, PIANO_LOWEST_MIDI, PIANO_HIGHEST_MIDI) - PIANO_LOWEST_MIDI) / 13);
}

/**
 * Frequenza della parziale n (1 = fondamentale) di una corda rigida.
 * Normalizzata in modo che la fondamentale resti esattamente intonata: solo le parziali superiori si allargano.
 */
export function partialFrequency(fundamental: number, n: number, b: number): number {
  return n * fundamental * Math.sqrt((1 + b * n * n) / (1 + b));
}

/** Costante di tempo (s) della coda della fondamentale: lunga nei bassi, breve negli acuti. */
export function fundamentalDecay(midi: number): number {
  // Do centrale ≈ 1.5 s (−60 dB in ~10 s), C8 ≈ 0.35 s
  return 4.5 * 2 ** (-(clamp(midi, PIANO_LOWEST_MIDI, PIANO_HIGHEST_MIDI) - PIANO_LOWEST_MIDI) / 24);
}

/** Tempo di smorzamento degli smorzatori al rilascio. */
export function releaseTime(midi: number): number {
  return 0.32 - 0.2 * registerPosition(midi);
}

/** Descrive una nota di pianoforte: parziali, colpo di martelletto e rilascio. */
export function pianoVoice(midi: number, fundamental: number, options: PianoOptions): PianoVoiceSpec {
  const velocity = clamp(options.velocity ?? 0.7, 0, 1);
  const pos = registerPosition(midi);
  const b = inharmonicity(midi);
  const nyquistLimit = options.sampleRate * 0.45;
  const maxFrequency = Math.min(MAX_PARTIAL_FREQUENCY, nyquistLimit);
  const maxPartials = clamp(Math.floor(options.maxPartials ?? MAX_PIANO_PARTIALS), 1, MAX_PIANO_PARTIALS);
  const tau1 = fundamentalDecay(midi);

  // Pendenza spettrale: più dolce (più brillante) con colpi forti e nei bassi.
  const rolloff = 1.15 + 0.9 * pos - 0.5 * velocity;

  const raw: PianoPartial[] = [];
  for (let n = 1; n <= maxPartials; n++) {
    const frequency = partialFrequency(fundamental, n, b);
    if (frequency >= maxFrequency) break;

    let gain = 1 / n ** rolloff;
    // Buco spettrale vicino alle armoniche multiple di 1/STRIKE_POSITION (8ª, 16ª...).
    gain *= 0.15 + 0.85 * Math.abs(Math.sin(Math.PI * n * STRIKE_POSITION)) ** 0.6;
    // La tavola armonica irradia poco le frequenze molto basse: nei bassi la fondamentale è più debole.
    if (frequency < 110) gain *= (frequency / 110) ** 0.8;

    const promptDecay = (0.35 * tau1) / (1 + 0.6 * (n - 1));
    const sustainDecay = (tau1 * (1.6 + 0.6 * (1 - pos))) / (1 + 0.45 * (n - 1));
    raw.push({
      frequency,
      gain,
      promptDecay,
      aftersoundLevel: 0.35 - 0.1 * pos,
      sustainDecay,
      // Cori più stretti negli acuti; la corda singola dei bassi profondi non batte.
      unisonDetuneCents: n <= DETUNED_PARTIALS && midi >= 32 ? 0.9 - 0.4 * pos : 0,
    });
  }

  const total = raw.reduce((sum, p) => sum + p.gain, 0) || 1;
  const partials = raw.map((p) => ({ ...p, gain: p.gain / total }));

  const hammer: HammerNoise = {
    frequency: clamp(fundamental * 6, 900, 5000),
    q: 0.9,
    gain: 0.025 + 0.06 * velocity,
    decay: 0.012 + 0.012 * (1 - pos),
  };

  return { partials, hammer, release: releaseTime(midi) };
}

/** Numero di oscillatori necessari per una nota (per stimare il carico). */
export function oscillatorCount(spec: PianoVoiceSpec): number {
  return spec.partials.reduce((sum, p) => sum + (p.unisonDetuneCents > 0 ? 2 : 1), 0);
}
