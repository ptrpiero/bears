export type IntervalId =
  | 'm2'
  | 'M2'
  | 'm3'
  | 'M3'
  | 'P4'
  | 'TT'
  | 'P5'
  | 'm6'
  | 'M6'
  | 'm7'
  | 'M7'
  | 'P8';

export interface Interval {
  id: IntervalId;
  semitones: number;
  /** Nome esteso, usato per feedback e aria-label. */
  name: string;
  /** Etichetta breve per i pulsanti. */
  short: string;
}

export const INTERVALS: readonly Interval[] = [
  { id: 'm2', semitones: 1, name: 'Seconda minore', short: '2ª min' },
  { id: 'M2', semitones: 2, name: 'Seconda maggiore', short: '2ª magg' },
  { id: 'm3', semitones: 3, name: 'Terza minore', short: '3ª min' },
  { id: 'M3', semitones: 4, name: 'Terza maggiore', short: '3ª magg' },
  { id: 'P4', semitones: 5, name: 'Quarta giusta', short: '4ª giusta' },
  { id: 'TT', semitones: 6, name: 'Tritono', short: 'Tritono' },
  { id: 'P5', semitones: 7, name: 'Quinta giusta', short: '5ª giusta' },
  { id: 'm6', semitones: 8, name: 'Sesta minore', short: '6ª min' },
  { id: 'M6', semitones: 9, name: 'Sesta maggiore', short: '6ª magg' },
  { id: 'm7', semitones: 10, name: 'Settima minore', short: '7ª min' },
  { id: 'M7', semitones: 11, name: 'Settima maggiore', short: '7ª magg' },
  { id: 'P8', semitones: 12, name: 'Ottava', short: 'Ottava' },
];

export const INTERVAL_IDS: readonly IntervalId[] = INTERVALS.map((i) => i.id);

const BY_ID = new Map<IntervalId, Interval>(INTERVALS.map((i) => [i.id, i]));

export function getInterval(id: IntervalId): Interval {
  const interval = BY_ID.get(id);
  if (!interval) throw new Error(`Intervallo sconosciuto: ${id}`);
  return interval;
}

export function isIntervalId(value: unknown): value is IntervalId {
  return typeof value === 'string' && BY_ID.has(value as IntervalId);
}

/** Ordina per ampiezza crescente e rimuove i duplicati. */
export function sortIntervalIds(ids: readonly IntervalId[]): IntervalId[] {
  return INTERVAL_IDS.filter((id) => ids.includes(id));
}
