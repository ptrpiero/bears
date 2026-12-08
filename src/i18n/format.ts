/**
 * Language-aware formatting of note names and numbers (pure: no React). Numbers go through
 * `Intl.NumberFormat` with the language's BCP 47 tag, so decimal separators and percent spacing
 * follow the language (`1,5` in Italian, `85 %` in French).
 */
import { formatNote } from '../logic/singing';
import { localeOf, type Language } from './translations';

/** Note name with octave in the language's names, scientific numbering (MIDI 60 = `C4`, `Do4`). */
export function noteName(midi: number, language: Language): string {
  return formatNote(midi, localeOf(language).noteNames);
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
