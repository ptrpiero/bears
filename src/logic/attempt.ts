import { INTERVALS, type IntervalId } from './intervals';
import type { Direction } from './modes';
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
/** Silenzio che chiude il tentativo dopo due note. */
export const END_SILENCE_MS = 600;
/** Silenzio che chiude il tentativo dopo una sola nota (più paziente: la seconda può tardare). */
export const END_SILENCE_ONE_NOTE_MS = 1500;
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

/** Il tentativo è finito: due note seguite da silenzio, una nota e più silenzio, o tempo scaduto. */
export function isAttemptOver(samples: readonly Sample[], now: number): boolean {
  const first = samples[0];
  if (!first) return false;
  if (now - first.time >= MAX_ATTEMPT_MS) return true;
  const noteCount = segmentNotes(samples).length;
  if (noteCount === 0) return false;
  const lastVoice = lastVoicedTime(samples);
  if (lastVoice === null) return false;
  const silence = now - lastVoice;
  return silence >= (noteCount >= 2 ? END_SILENCE_MS : END_SILENCE_ONE_NOTE_MS);
}

export interface AttemptResult {
  /** 'interval': due o più note, si misura l'intervallo; 'single': una sola nota, confrontata con il bersaglio. */
  kind: 'interval' | 'single';
  /** Riuscito: scarto entro la tolleranza. */
  hit: boolean;
  /** Riuscito, quasi riuscito o da rifare. */
  grade: 'hit' | 'close' | 'miss';
  /** Scarto dall'intervallo richiesto, in cent (positivo = troppo largo / troppo alta). */
  errorCents: number;
  /** Intervallo cantato in semitoni (con segno), solo per kind 'interval'. */
  sungSemitones: number | null;
  /** Note usate per la valutazione (partenza e arrivo, o la sola nota). */
  notes: SungNote[];
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Giudizio dal solo scarto di intonazione: la tolleranza scelta è quella che conta davvero. */
export function gradeForError(errorCents: number, tolerance: number): 'hit' | 'close' | 'miss' {
  const error = Math.abs(errorCents);
  if (error <= tolerance) return 'hit';
  return error <= CLOSE_FACTOR * tolerance ? 'close' : 'miss';
}

/** Intervallo (con direzione) più vicino a una distanza in semitoni, o null se non corrisponde a nessuno. */
export function nearestInterval(semitones: number): { id: IntervalId; direction: 'ascending' | 'descending' } | null {
  const size = Math.round(Math.abs(semitones));
  const found = INTERVALS.find((i) => i.semitones === size);
  if (!found) return null;
  return { id: found.id, direction: semitones < 0 ? 'descending' : 'ascending' };
}

/** Livello 0–1 per l'anello che pulsa con la voce. */
export function voiceLevel(rmsValue: number): number {
  return clamp01(rmsValue / VOICE_LEVEL_MAX);
}

/**
 * Sceglie partenza e arrivo tra le note sentite. L'arrivo è l'ultima nota (così una correzione
 * conta); la partenza è, tra le precedenti, quella più vicina alla nota di riferimento a meno di
 * ottave (così un rumore iniziale o un arrivo sbagliato poi corretto non la sostituiscono).
 */
export function pickNotes(notes: readonly SungNote[], startMidi: number): [SungNote, SungNote] | null {
  if (notes.length < 2) return null;
  const target = notes[notes.length - 1] as SungNote;
  let start = notes[0] as SungNote;
  for (const note of notes.slice(1, -1)) {
    if (Math.abs(foldCents((note.midi - startMidi) * 100)) < Math.abs(foldCents((start.midi - startMidi) * 100))) {
      start = note;
    }
  }
  return [start, target];
}

/**
 * Valuta un tentativo. Con due o più note misura l'intervallo tra partenza e arrivo (vedi
 * pickNotes) rispetto a quello richiesto; con una sola nota la confronta con il bersaglio a meno
 * di ottave. Il giudizio dipende solo dall'intonazione. Restituisce null se non c'è nessuna nota.
 */
export function evaluateAttempt(
  samples: readonly Sample[],
  question: { startMidi: number; endMidi: number },
  tolerance: number,
): AttemptResult | null {
  const all = segmentNotes(samples);
  if (all.length === 0) return null;
  const expected = question.endMidi - question.startMidi;
  const pair = pickNotes(all, question.startMidi);

  let errorCents: number;
  let sungSemitones: number | null = null;
  let notes: SungNote[];
  if (pair) {
    const [a, b] = pair;
    sungSemitones = b.midi - a.midi;
    errorCents = (sungSemitones - expected) * 100;
    notes = [a, b];
  } else {
    const only = all[0] as SungNote;
    errorCents = foldCents((only.midi - question.endMidi) * 100);
    notes = [only];
  }

  const grade = gradeForError(errorCents, tolerance);
  return { kind: pair ? 'interval' : 'single', hit: grade === 'hit', grade, errorCents, sungSemitones, notes };
}

/**
 * Da che parte è finita la nota d'arrivo rispetto a quella giusta, per un tentativo non riuscito.
 * Con l'intervallo: troppo largo in salita (o troppo stretto in discesa) vuol dire arrivo alto.
 * L'armonico (non usato nel canto) vale come salita, dalla nota bassa alla alta.
 */
export function targetOffset(
  result: Pick<AttemptResult, 'hit' | 'kind' | 'errorCents'>,
  direction: Direction,
): 'high' | 'low' | null {
  if (result.hit || result.errorCents === 0) return null;
  const sharp = result.kind === 'single' || direction !== 'descending' ? result.errorCents > 0 : result.errorCents < 0;
  return sharp ? 'high' : 'low';
}
