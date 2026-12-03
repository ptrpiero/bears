import { A4_FREQUENCY, A4_MIDI } from '../audio/midi';
import type { Language } from '../i18n/translations';

export const TOLERANCE_MIN = 10;
export const TOLERANCE_MAX = 50;
export const TOLERANCE_DEFAULT = 25;

/** Durata per cui la nota va tenuta entro la tolleranza per essere considerata corretta. */
export const HOLD_MS = 600;
/** Interruzioni (respiro, consonanti) tollerate dentro la tenuta. */
export const MAX_GAP_MS = 150;
/** Finestra di frame conservata. */
export const HISTORY_MS = 2000;

export interface Frame {
  /** Istante in ms (monotono). */
  time: number;
  /** Scarto in cent dall'altezza bersaglio, o null se non c'è voce rilevata. */
  cents: number | null;
}

/** Frequenza → numero MIDI frazionario. */
export function frequencyToMidi(frequency: number): number {
  return A4_MIDI + 12 * Math.log2(frequency / A4_FREQUENCY);
}

/** Riporta uno scarto in cent nell'intervallo (−600, 600]: ignora le differenze di ottava. */
export function foldCents(cents: number): number {
  const folded = ((((cents + 600) % 1200) + 1200) % 1200) - 600;
  return folded === -600 ? 600 : folded;
}

/**
 * Scarto in cent tra la frequenza cantata e la nota bersaglio, a meno di ottave:
 * una voce maschile può cantare l'ottava sotto senza essere penalizzata.
 */
export function centsFromTarget(frequency: number, targetMidi: number): number {
  return foldCents((frequencyToMidi(frequency) - targetMidi) * 100);
}

export function isInTune(cents: number, tolerance: number): boolean {
  return Math.abs(cents) <= tolerance;
}

/** Scarta i frame più vecchi di HISTORY_MS rispetto all'ultimo. */
export function pruneFrames(frames: readonly Frame[], now: number): Frame[] {
  return frames.filter((f) => now - f.time <= HISTORY_MS);
}

/**
 * Da quanti ms la voce è entro la tolleranza (fino all'ultimo frame con voce).
 * Conta una serie ininterrotta di frame intonati, con buchi di silenzio fino a
 * MAX_GAP_MS; un frame con voce ma stonato azzera il conteggio. Restituisce 0 se
 * l'ultimo frame con voce è stonato o se la voce manca da più di MAX_GAP_MS.
 */
export function inTuneDuration(frames: readonly Frame[], tolerance: number): number {
  const lastTime = frames.length > 0 ? (frames[frames.length - 1] as Frame).time : 0;
  let newest: number | null = null;
  let start = 0;
  for (let i = frames.length - 1; i >= 0; i--) {
    const { time, cents } = frames[i] as Frame;
    if (cents === null) continue; // silenzio: lo giudicano i controlli sul tempo
    if (!isInTune(cents, tolerance)) break;
    if (newest === null) {
      if (lastTime - time > MAX_GAP_MS) return 0;
      newest = time;
    } else if (start - time > MAX_GAP_MS) {
      break;
    }
    start = time;
  }
  return newest === null ? 0 : newest - start;
}

/** Mediana degli ultimi n scarti con voce (per un indicatore stabile). */
export function recentMedian(frames: readonly Frame[], n = 5): number | null {
  const values: number[] = [];
  for (let i = frames.length - 1; i >= 0 && values.length < n; i--) {
    const c = (frames[i] as Frame).cents;
    if (c !== null) values.push(c);
  }
  if (values.length === 0) return null;
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? (values[mid] as number) : ((values[mid - 1] as number) + (values[mid] as number)) / 2;
}

const NAMES: Record<Language, readonly string[]> = {
  it: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
  en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
};

/** Nome della nota con ottava (C4 = MIDI 60), nella lingua scelta. */
export function noteName(midi: number, language: Language): string {
  const rounded = Math.round(midi);
  const name = NAMES[language][((rounded % 12) + 12) % 12] as string;
  return `${name}${Math.floor(rounded / 12) - 1}`;
}
