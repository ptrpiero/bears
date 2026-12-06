import { describe, expect, it } from 'vitest';
import {
  afterAttempt,
  afterHelp,
  availablePoints,
  dismissStruggle,
  EMPTY_PROGRESS,
  finalPoints,
  isStruggling,
  newSingSession,
  pointsFor,
  recordSingRound,
  type Points,
  type RoundProgress,
} from './score';

function play(steps: ('hit' | 'miss' | 'help')[]): RoundProgress {
  return steps.reduce<RoundProgress>(
    (p, step) => (step === 'help' ? afterHelp(p) : afterAttempt(p, step === 'hit')),
    EMPTY_PROGRESS,
  );
}

describe('punteggio del quesito', () => {
  it('3 al primo tentativo, 2 entro tre, 1 con aiuti, 0 dopo il terzo', () => {
    expect(pointsFor(1, false)).toBe(3);
    expect(pointsFor(2, false)).toBe(2);
    expect(pointsFor(3, false)).toBe(2);
    expect(pointsFor(1, true)).toBe(1);
    expect(pointsFor(3, true)).toBe(1);
    expect(pointsFor(4, false)).toBe(0);
    expect(pointsFor(4, true)).toBe(0);
  });

  it('segue i tentativi e gli aiuti', () => {
    expect(finalPoints(play(['hit']))).toBe(3);
    expect(finalPoints(play(['miss', 'miss', 'hit']))).toBe(2);
    expect(finalPoints(play(['miss', 'help', 'hit']))).toBe(1);
    expect(finalPoints(play(['miss', 'miss', 'miss', 'hit']))).toBe(0);
    expect(finalPoints(play(['miss']))).toBe(0);
    expect(finalPoints(EMPTY_PROGRESS)).toBe(0);
  });

  it('dopo la riuscita i punti non cambiano più', () => {
    const done = play(['hit', 'miss', 'help']);
    expect(done.points).toBe(3);
    expect(done.attempts).toBe(2);
    expect(done.helped).toBe(false);
  });

  it('punti ancora ottenibili', () => {
    expect(availablePoints(EMPTY_PROGRESS)).toBe(3);
    expect(availablePoints(play(['miss']))).toBe(2);
    expect(availablePoints(play(['help']))).toBe(1);
    expect(availablePoints(play(['miss', 'miss', 'miss']))).toBe(0);
    expect(availablePoints(play(['miss', 'hit']))).toBe(2);
  });

  it('non modifica l’andamento di partenza', () => {
    afterAttempt(EMPTY_PROGRESS, true);
    afterHelp(EMPTY_PROGRESS);
    expect(EMPTY_PROGRESS).toEqual({ attempts: 0, helped: false, points: null });
  });
});

describe('sessione di canto', () => {
  const rounds = (level: 1 | 2, points: Points[]) =>
    points.reduce((s, p) => recordSingRound(s, level, p, 3), newSingSession(level));

  it('sblocca le discese dopo tre quesiti di fila con almeno 2 punti', () => {
    expect(rounds(2, [3, 2]).descendingUnlocked).toBe(false);
    expect(rounds(2, [3, 1, 2, 3]).descendingUnlocked).toBe(false);
    expect(rounds(2, [3, 2, 3]).descendingUnlocked).toBe(true);
    // una volta sbloccate restano sbloccate nella sessione
    expect(rounds(2, [3, 2, 3, 0, 0]).descendingUnlocked).toBe(true);
  });

  it('cambiando livello si riparte da zero', () => {
    const s = recordSingRound(rounds(2, [3, 3, 3]), 1, 3, 3);
    expect(s.level).toBe(1);
    expect(s.recent).toEqual([3]);
    expect(s.descendingUnlocked).toBe(false);
  });

  it('suggerisce il livello precedente quando i punti degli ultimi quesiti sono pochi', () => {
    expect(isStruggling(rounds(2, [0, 1, 0]), 2)).toBe(false); // troppo pochi quesiti
    expect(isStruggling(rounds(2, [0, 1, 1, 1]), 2)).toBe(true);
    expect(isStruggling(rounds(2, [0, 0, 1, 3]), 2)).toBe(false);
    expect(isStruggling(rounds(2, [0, 0, 0, 0]), 1)).toBe(false); // livello diverso
    // conta solo la finestra più recente
    expect(isStruggling(rounds(2, [0, 0, 0, 0, 3, 3, 3, 3]), 2)).toBe(false);
  });

  it('"resta qui" azzera il conteggio', () => {
    const s = dismissStruggle(rounds(2, [0, 0, 0, 0]));
    expect(isStruggling(s, 2)).toBe(false);
    expect(isStruggling(recordSingRound(s, 2, 0, 3), 2)).toBe(false);
  });
});
