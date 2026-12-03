import { describe, expect, it } from 'vitest';
import { INTERVAL_IDS, sortIntervalIds } from './intervals';
import { intervalsForLevel, resolveIntervals } from './levels';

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

  it('livello 4 contiene tutti i 12 intervalli', () => {
    expect(sorted(4)).toEqual([...INTERVAL_IDS]);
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
