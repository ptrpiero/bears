import { describe, expect, it } from 'vitest';
import { degreeFunction, writeDegree } from './notation';
import { DIATONIC_DEGREES, degreeSymbol, CHROMATIC_DEGREES } from './degrees';

describe('degree notation', () => {
  it('is upper-case Roman numerals in Italian, accidentals kept', () => {
    expect(DIATONIC_DEGREES.map((d) => writeDegree('it', d))).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']);
    expect(writeDegree('it', 'b3')).toBe('♭III');
    expect(writeDegree('it', '#4')).toBe('♯IV');
  });

  it('is digits everywhere else', () => {
    for (const language of ['en', 'de', 'es', 'fr', 'pt'] as const) {
      expect(CHROMATIC_DEGREES.map((d) => writeDegree(language, d))).toEqual(CHROMATIC_DEGREES.map(degreeSymbol));
    }
  });

  it('names the function of a degree in Italian only', () => {
    expect(DIATONIC_DEGREES.map((d) => degreeFunction('it', 'major', d))).toEqual([
      'la tonica', 'la sopratonica', 'la mediante', 'la sottodominante', 'la dominante', 'la sopradominante', 'la sensibile',
    ]);
    expect(degreeFunction('en', 'major', '5')).toBeNull();
  });

  it('follows the mode: the lowered 7 is the subtonic of a minor key, the raised one its leading tone', () => {
    expect(degreeFunction('it', 'minor', 'b7')).toBe('la sottotonica');
    expect(degreeFunction('it', 'minor', '7')).toBe('la sensibile');
    expect(degreeFunction('it', 'minor', 'b3')).toBe('la mediante');
    expect(degreeFunction('it', 'minor', 'b6')).toBe('la sopradominante');
    // Chromatic notes of a major key have no function name of their own.
    for (const degree of ['b2', 'b3', '#4', 'b6', 'b7'] as const) expect(degreeFunction('it', 'major', degree)).toBeNull();
  });
});
