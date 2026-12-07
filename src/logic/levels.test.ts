import { describe, expect, it } from 'vitest';
import { CHOOSE_INTERVAL_IDS, INTERVAL_IDS, sortIntervalIds } from './intervals';
import {
  intervalsForLevel,
  EXPERIENCES,
  intervalsForSingLevel,
  levelsForExperience,
  resolveIntervals,
  resolveSingIntervals,
  singDirections,
  singPool,
  toggleCustomInterval,
} from './levels';

const sorted = (level: 1 | 2 | 3 | 4) => sortIntervalIds(intervalsForLevel(level));

describe('livelli', () => {
  it('livello 1: 3a magg, 5a giusta, ottava', () => {
    expect(sorted(1)).toEqual(['M3', 'P5', 'P8']);
  });

  it('livello 2 aggiunge 2a magg, 4a giusta, 6a magg', () => {
    expect(sorted(2)).toEqual(['M2', 'M3', 'P4', 'P5', 'M6', 'P8']);
  });

  it('livello 3 aggiunge gli intervalli minori e la 7a magg', () => {
    expect(sorted(3)).toEqual(['m2', 'M2', 'm3', 'M3', 'P4', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8']);
  });

  it('livello 4 contiene tutti i 12 intervalli, senza l’unisono', () => {
    expect(sorted(4)).toEqual([...CHOOSE_INTERVAL_IDS]);
    expect(sorted(4)).not.toContain('P1');
  });

  it('nessun duplicato', () => {
    const l4 = intervalsForLevel(4);
    expect(new Set(l4).size).toBe(l4.length);
  });

  it('resolveIntervals usa la selezione manuale in modalità personalizzata', () => {
    expect(resolveIntervals('custom', ['m2', 'TT'])).toEqual(['m2', 'TT']);
    expect(resolveIntervals(1, ['m2', 'TT'])).toEqual(['M3', 'P5', 'P8']);
  });
});

describe('livelli del canto', () => {
  const sortedSing = (level: 1 | 2 | 3 | 4) => sortIntervalIds(intervalsForSingLevel(level));

  it('dalle note vicine ai salti', () => {
    expect(sortedSing(1)).toEqual(['P1', 'M2']);
    expect(sortedSing(2)).toEqual(['P1', 'm2', 'M2', 'm3', 'M3']);
    expect(sortedSing(3)).toEqual(['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'P5', 'P8']);
    expect(sortedSing(4)).toEqual([...INTERVAL_IDS]);
    const l4 = intervalsForSingLevel(4);
    expect(new Set(l4).size).toBe(l4.length);
  });

  it('personalizzato: la selezione manuale, unisono compreso', () => {
    expect(resolveSingIntervals('custom', ['P1', 'P5'])).toEqual(['P1', 'P5']);
    expect(resolveSingIntervals(1, ['P5'])).toEqual(['P1', 'M2']);
  });

  it('direzioni: prima solo in salita, poi anche in discesa', () => {
    expect(singDirections(1, false)).toEqual(['ascending']);
    expect(singDirections(1, true)).toEqual(['ascending']);
    expect(singDirections(2, false)).toEqual(['ascending']);
    expect(singDirections(2, true)).toEqual(['ascending', 'descending']);
    expect(singDirections(3, false)).toEqual(['ascending', 'descending']);
    expect(singDirections(4, false)).toEqual(['ascending', 'descending']);
  });

  it('con i livelli decide il livello, con il personalizzato la direzione scelta', () => {
    expect(singPool(1, [], 'descending', false)).toMatchObject({ mode: 'ascending', intervals: ['P1', 'M2'] });
    expect(singPool(3, [], 'ascending', false).mode).toBe('mixed');
    expect(singPool('custom', ['m3', 'P5'], 'descending', false)).toMatchObject({
      mode: 'descending',
      intervals: ['m3', 'P5'],
    });
    expect(singPool('custom', ['m3', 'P5'], 'harmonic', false).mode).toBe('ascending');
  });
});

describe('levelsForExperience', () => {
  it('maps every experience to the same starting level for listening and singing', () => {
    expect(EXPERIENCES.map(levelsForExperience)).toEqual([
      { level: 1, singLevel: 1 },
      { level: 1, singLevel: 1 },
      { level: 2, singLevel: 2 },
      { level: 3, singLevel: 3 },
    ]);
  });
});

describe('toggleCustomInterval', () => {
  it('adds an interval keeping the list sorted', () => {
    expect(toggleCustomInterval(['P5', 'M3'], 'm2')).toEqual(sortIntervalIds(['P5', 'M3', 'm2']));
  });

  it('removes an interval', () => {
    expect(toggleCustomInterval(['M3', 'P5', 'P8'], 'P5')).toEqual(['M3', 'P8']);
  });

  it('never goes below the minimum number of intervals', () => {
    expect(toggleCustomInterval(['M3', 'P5'], 'P5')).toEqual(['M3', 'P5']);
  });
});
