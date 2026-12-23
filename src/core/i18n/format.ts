/**
 * Language-aware formatting of note names and numbers (pure: no React). Numbers go through
 * `Intl.NumberFormat` with the language's BCP 47 tag, so decimal separators and percent spacing
 * follow the language (`1,5` in Italian, `85 %` in French).
 */
import { formatNote, pitchClass } from '../singing/logic/singing';
import { localeOf, type Language } from './translations';

export const ACCIDENTAL_PREFERENCES = ['auto', 'sharp', 'flat'] as const;
export type AccidentalPreference = typeof ACCIDENTAL_PREFERENCES[number];
export const DEFAULT_ACCIDENTALS: AccidentalPreference = 'auto';

export function isAccidentalPreference(value: unknown): value is AccidentalPreference {
  return ACCIDENTAL_PREFERENCES.some(preference => preference === value);
}

const AUTO_FLATS = [3, 8, 10];

/** Auto follows common spellings in the repertoire: C♯, E♭, F♯, A♭, B♭. */
function hasFlatSpelling(midi: number, accidentals: AccidentalPreference): boolean {
  return accidentals === 'flat' || (accidentals === 'auto' && AUTO_FLATS.includes(pitchClass(midi)));
}

/** Visible note name in scientific numbering (MIDI 60 = `C4`, `Do4`). */
export function noteName(midi: number, language: Language, accidentals: AccidentalPreference = DEFAULT_ACCIDENTALS): string {
  const locale = localeOf(language);
  const names = hasFlatSpelling(midi, accidentals) ? locale.noteNamesFlat : locale.noteNames;
  return formatNote(midi, names);
}

/** The same note spelling in words, with a space before the octave for assistive technology. */
export function spokenNoteName(midi: number, language: Language, accidentals: AccidentalPreference = DEFAULT_ACCIDENTALS): string {
  const locale = localeOf(language);
  const names = hasFlatSpelling(midi, accidentals) ? locale.spokenNoteNamesFlat : locale.spokenNoteNames;
  return formatNote(midi, names, ' ');
}

/** Usual spelling of a key on a black note, by pitch class: major keys take flats but F♯, minor ones sharps but E♭ and B♭. */
const FLAT_KEYS = { major: [1, 3, 8, 10], minor: [3, 10] } as const;

/** The tonic that names a key: its note without the octave, written and in words. German writes the minor keys in lower case ("a-Moll"). */
export function keyNote(midi: number, mode: 'major' | 'minor', language: Language, accidentals: AccidentalPreference = DEFAULT_ACCIDENTALS): { name: string; spoken: string } {
  const locale = localeOf(language);
  const pc = pitchClass(midi);
  const flat = accidentals === 'flat' || (accidentals === 'auto' && (FLAT_KEYS[mode] as readonly number[]).includes(pc));
  const name = (flat ? locale.noteNamesFlat : locale.noteNames)[pc] ?? '';
  const spoken = (flat ? locale.spokenNoteNamesFlat : locale.spokenNoteNames)[pc] ?? '';
  return { name: language === 'de' && mode === 'minor' ? name.toLowerCase() : name, spoken };
}

export function formatSignedCents(language: Language, cents: number): string {
  return numberFormat(language, 'signedCents', { signDisplay: 'exceptZero', maximumFractionDigits: 0 }).format(cents);
}

const formats = new Map<string, Intl.NumberFormat>();

function numberFormat(language: Language, kind: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const id = `${language}|${kind}`;
  let format = formats.get(id);
  if (!format) {
    format = new Intl.NumberFormat(localeOf(language).tag, options);
    formats.set(id, format);
  }
  return format;
}

/** A number with exactly `digits` decimals (`1.5` → `1,5` in Italian, `1.5` in English). */
export function formatDecimal(language: Language, value: number, digits: number): string {
  return numberFormat(language, `decimal${digits}`, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** A percentage given from 0 to 100, rounded to a whole number (`85` → `85%`, `85 %` in French). */
export function formatPercent(language: Language, percent: number): string {
  return numberFormat(language, 'percent', { style: 'percent', maximumFractionDigits: 0 }).format(percent / 100);
}
