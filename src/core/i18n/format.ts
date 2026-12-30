/**
 * Language-aware formatting of note names and numbers (pure: no React). Numbers go through
 * `Intl.NumberFormat` with the language's BCP 47 tag, so decimal separators and percent spacing
 * follow the language (`1,5` in Italian, `85 %` in French).
 */
import { formatNote, pitchClass } from '../singing/logic/singing';
import { localeOf, type Language } from './translations';

/** Visible note name in scientific numbering (MIDI 60 = `C4`, `Do4`). */
export function noteName(midi: number, language: Language): string {
  return formatNote(midi, localeOf(language).noteNames);
}

/** The same note spelling in words, with a space before the octave for assistive technology. */
export function spokenNoteName(midi: number, language: Language): string {
  return formatNote(midi, localeOf(language).spokenNoteNames, ' ');
}

/**
 * The tonic that names a key: its note without the octave, written and in words. Two keys are not spelled like their
 * note: D♭ major (C♯) and G♯ minor (A♭). German writes the minor keys in lower case ("a-Moll").
 */
export function keyNote(midi: number, mode: 'major' | 'minor', language: Language): { name: string; spoken: string } {
  const locale = localeOf(language);
  const pc = pitchClass(midi);
  const [name, spoken] = mode === 'major' && pc === 1 ? locale.dFlat
    : mode === 'minor' && pc === 8 ? locale.gSharp
      : [locale.noteNames[pc]!, locale.spokenNoteNames[pc]!];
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
