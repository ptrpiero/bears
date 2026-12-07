import { foldCents, frequencyToMidi } from './singing';

/** Lettura del microfono: altezza in MIDI frazionario, o null se non c'è voce. */
export interface Sample {
  /** Istante in ms (monotono). */
  time: number;
  midi: number | null;
}

/** Nota cantata: tratto di voce stabile. */
export interface SungNote {
  start: number;
  end: number;
  /** Altezza mediana (MIDI frazionario). */
  midi: number;
}

/** Durata minima di una nota perché conti (i glissati tra due note restano fuori). */
export const MIN_NOTE_MS = 250;
/** Oltre questo scarto dalla nota in corso (cent) si considera iniziata un'altra nota. */
export const SPLIT_CENTS = 70;
/** Interruzioni (respiro, consonanti) tollerate dentro una nota. */
export const MAX_GAP_MS = 150;
/** Silenzio che chiude il tentativo dopo una nota. */
export const END_SILENCE_MS = 900;
/** Durata massima di un tentativo dal primo campione utile. */
export const MAX_ATTEMPT_MS = 15000;
/** Fino a quante volte la tolleranza un tentativo non riuscito si definisce "quasi". */
export const CLOSE_FACTOR = 2;
/** Volume (RMS) sotto il quale non si considera voce; sopra, l'anello pulsa. */
export const VOICE_LEVEL_MAX = 0.12;
/** Dopo quanti ms senza alcuna voce si avvisa che il microfono non sente. */
export const NO_VOICE_HINT_MS = 5000;

export function frequencyToSample(time: number, frequency: number | null): Sample {
  return { time, midi: frequency === null ? null : frequencyToMidi(frequency) };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

interface Run {
  start: number;
  end: number;
  midis: number[];
}

function toNote(run: Run): SungNote {
  return { start: run.start, end: run.end, midi: median(run.midis) };
}

/**
 * Raggruppa i campioni in note stabili. Una nota continua finché la voce resta entro
 * SPLIT_CENTS dalla sua altezza mediana e le interruzioni durano al più MAX_GAP_MS.
 * Le note più brevi di MIN_NOTE_MS (glissati, rumore) vengono scartate.
 */
export function segmentNotes(samples: readonly Sample[]): SungNote[] {
  const notes: SungNote[] = [];
  let run: Run | null = null;
  const close = (): void => {
    if (run && run.end - run.start >= MIN_NOTE_MS) notes.push(toNote(run));
    run = null;
  };
  for (const { time, midi } of samples) {
    if (midi === null) continue;
    if (run && time - run.end <= MAX_GAP_MS && Math.abs(midi - median(run.midis)) * 100 <= SPLIT_CENTS) {
      run.end = time;
      run.midis.push(midi);
    } else {
      close();
      run = { start: time, end: time, midis: [midi] };
    }
  }
  close();
  return notes;
}

/** Tempo dell'ultimo campione con voce, o null se non c'è mai stata. */
export function lastVoicedTime(samples: readonly Sample[]): number | null {
  for (let i = samples.length - 1; i >= 0; i--) {
    const s = samples[i] as Sample;
    if (s.midi !== null) return s.time;
  }
  return null;
}

/** Il tentativo è finito: una nota seguita da silenzio, oppure tempo scaduto. */
export function isAttemptOver(samples: readonly Sample[], now: number): boolean {
  const first = samples[0];
  if (!first) return false;
  if (now - first.time >= MAX_ATTEMPT_MS) return true;
  if (segmentNotes(samples).length === 0) return false;
  const lastVoice = lastVoicedTime(samples);
  return lastVoice !== null && now - lastVoice >= END_SILENCE_MS;
}

export interface AttemptResult {
  /** Riuscito: scarto entro la tolleranza. */
  hit: boolean;
  /** Riuscito, quasi riuscito o da rifare. */
  grade: 'hit' | 'close' | 'miss';
  /** Scarto dalla nota d'arrivo a meno di ottave, in cent, in (−600, 600] (positivo = troppo alta). */
  errorCents: number;
  /** Nota cantata valutata (l'ultima nota stabile), nell'ottava in cui è stata cantata. */
  note: SungNote;
  /** Nota cantata riportata nell'ottava della nota d'arrivo (MIDI frazionario). */
  foldedMidi: number;
}

/** Giudizio dal solo scarto di intonazione: la tolleranza scelta è quella che conta davvero. */
export function gradeForError(errorCents: number, tolerance: number): 'hit' | 'close' | 'miss' {
  const error = Math.abs(errorCents);
  if (error <= tolerance) return 'hit';
  return error <= CLOSE_FACTOR * tolerance ? 'close' : 'miss';
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Livello 0–1 per l'anello che pulsa con la voce. */
export function voiceLevel(rmsValue: number): number {
  return clamp01(rmsValue / VOICE_LEVEL_MAX);
}

/**
 * Valuta un tentativo: si canta solo la nota d'arrivo. L'ultima nota stabile viene confrontata con
 * la nota d'arrivo senza contare l'ottava; eventuali note precedenti (per esempio la partenza,
 * cantata per orientarsi) sono ignorate. Restituisce null se non c'è nessuna nota.
 */
export function evaluateAttempt(
  samples: readonly Sample[],
  targetMidi: number,
  tolerance: number,
): AttemptResult | null {
  const notes = segmentNotes(samples);
  const note = notes[notes.length - 1];
  if (!note) return null;
  const errorCents = foldCents((note.midi - targetMidi) * 100);
  const grade = gradeForError(errorCents, tolerance);
  return { hit: grade === 'hit', grade, errorCents, note, foldedMidi: targetMidi + errorCents / 100 };
}

/** Ampiezza (cent) della corsia della guida dal vivo sopra e sotto la nota d'arrivo. */
export const GUIDE_RANGE_CENTS = 300;

/**
 * Posizione verticale nella corsia della guida, da 0 (in basso) a 1 (in alto), con la nota d'arrivo
 * al centro. La fascia segue l'ottava in cui si canta: conta solo lo scarto a meno di ottave.
 * Oltre GUIDE_RANGE_CENTS il punto resta al bordo.
 */
export function guidePosition(sungMidi: number, targetMidi: number, range = GUIDE_RANGE_CENTS): number {
  const cents = foldCents((sungMidi - targetMidi) * 100);
  return clamp01(0.5 + cents / (2 * range));
}

/**
 * Inverse of `guidePosition`: the octave-folded error (cents) a position in the guide lane stands
 * for, clamped to ±range at the edges. Used to describe the guide dot without sight.
 */
export function guideCents(position: number, range = GUIDE_RANGE_CENTS): number {
  return (position - 0.5) * 2 * range;
}

/** Ampiezza dell'indicatore dello scarto, in multipli della tolleranza per parte. */
export const GAUGE_TOLERANCES = 4;

/** Posizione (0–1, nota giusta al centro) dello scarto sull'indicatore orizzontale del risultato. */
export function gaugePosition(errorCents: number, tolerance: number): number {
  return clamp01(0.5 + errorCents / (2 * GAUGE_TOLERANCES * tolerance));
}
