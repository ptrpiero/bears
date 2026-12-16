import { expect, it } from 'vitest';
import { GAP_BETWEEN_NOTES, HARMONIC_LENGTH, intervalNotes } from '../../audio/envelope';
import { litPlan } from './playbackPlan';

it('holds both harmonic keys together from speaker onset, with the harmonic gain and length', () => {
  const notes = intervalNotes(60, 67, true, 1);
  expect(notes.map((note) => note.gain)).toEqual([0.625, 0.625]);
  expect(litPlan(notes, 80)).toEqual([
    { atMs: 80, lit: [60, 67] },
    { atMs: 80 + HARMONIC_LENGTH * 1000, lit: [] },
  ]);
});

it('releases the first key before the second attack and rounds fractional latency up', () => {
  const notes = intervalNotes(60, 53, false, 1);
  expect(notes.map((note) => note.gain ?? 1)).toEqual([1, 1]);
  expect(litPlan(notes, 79.5)).toEqual([
    { atMs: 80, lit: [60] },
    { atMs: 1080, lit: [] },
    { atMs: 1080 + GAP_BETWEEN_NOTES * 1000, lit: [53] },
    { atMs: 2080 + GAP_BETWEEN_NOTES * 1000, lit: [] },
  ]);
});
