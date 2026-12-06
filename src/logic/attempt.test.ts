import { describe, expect, it } from 'vitest';
import {
  END_SILENCE_MS,
  END_SILENCE_ONE_NOTE_MS,
  evaluateAttempt,
  HIT_SCORE,
  isAttemptOver,
  MAX_ATTEMPT_MS,
  segmentNotes,
  gradeForScore,
  nearestInterval,
  voiceLevel,
  type Sample,
} from './attempt';

const STEP = 50;

/** Campioni ogni 50 ms: `midi` costante (o null = silenzio) per `ms` millisecondi da `from`. */
function hold(from: number, ms: number, midi: number | null, jitter = 0): Sample[] {
  const out: Sample[] = [];
  for (let t = from, i = 0; t < from + ms; t += STEP, i++) {
    out.push({ time: t, midi: midi === null ? null : midi + (i % 2 ? jitter : -jitter) / 100 });
  }
  return out;
}

const question = { startMidi: 60, endMidi: 64 }; // terza maggiore su
const TOL = 25;

describe('segmentNotes', () => {
  it('separa due note tenute', () => {
    const notes = segmentNotes([...hold(0, 700, 60), ...hold(700, 700, 64)]);
    expect(notes).toHaveLength(2);
    expect(notes[0]?.midi).toBeCloseTo(60, 6);
    expect(notes[1]?.midi).toBeCloseTo(64, 6);
  });

  it('scarta note troppo brevi e glissati', () => {
    const glide: Sample[] = [];
    for (let i = 0; i <= 8; i++) glide.push({ time: 700 + i * STEP, midi: 60 + (i / 8) * 4 });
    const notes = segmentNotes([...hold(0, 700, 60), ...glide, ...hold(1150, 700, 64)]);
    expect(notes.map((n) => Math.round(n.midi))).toEqual([60, 64]);
    expect(segmentNotes(hold(0, 150, 60))).toHaveLength(0);
  });

  it('tollera buchi brevi dentro una nota ma non lunghi', () => {
    const short = [...hold(0, 300, 60), ...hold(300, 100, null), ...hold(400, 300, 60)];
    expect(segmentNotes(short)).toHaveLength(1);
    const long = [...hold(0, 300, 60), ...hold(300, 400, null), ...hold(700, 300, 60)];
    expect(segmentNotes(long)).toHaveLength(2);
  });

  it('non si lascia ingannare da piccole oscillazioni', () => {
    expect(segmentNotes(hold(0, 800, 60, 30))).toHaveLength(1);
  });
});

describe('evaluateAttempt', () => {
  it('nessuna nota → null', () => {
    expect(evaluateAttempt([], question, TOL)).toBeNull();
    expect(evaluateAttempt(hold(0, 1000, null), question, TOL)).toBeNull();
  });

  it('valuta l’intervallo cantato, non l’intonazione assoluta', () => {
    // Entrambe le note 40 cent sotto: l’intervallo è giusto.
    const samples = [...hold(0, 800, 59.6), ...hold(900, 800, 63.6)];
    const result = evaluateAttempt(samples, question, TOL);
    expect(result?.kind).toBe('interval');
    expect(result?.errorCents).toBeCloseTo(0, 6);
    expect(result?.grade).toBe('hit');
    expect(result?.hit).toBe(true);
  });

  it('intervallo giusto cantato in un’altra ottava', () => {
    const result = evaluateAttempt([...hold(0, 800, 48), ...hold(900, 800, 52)], question, TOL);
    expect(result?.errorCents).toBeCloseTo(0, 6);
    expect(result?.hit).toBe(true);
  });

  it('intervallo sbagliato → non riuscito', () => {
    const result = evaluateAttempt([...hold(0, 800, 60), ...hold(900, 800, 65)], question, TOL);
    expect(result?.errorCents).toBeCloseTo(100, 6);
    expect(result?.hit).toBe(false);
    expect(result?.sungSemitones).toBeCloseTo(5, 6);
  });

  it('direzione sbagliata → non riuscito', () => {
    const result = evaluateAttempt([...hold(0, 800, 64), ...hold(900, 800, 60)], question, TOL);
    expect(result?.hit).toBe(false);
    expect(result?.grade).toBe('miss');
  });

  it('intervallo discendente', () => {
    const down = { startMidi: 67, endMidi: 62 };
    const result = evaluateAttempt([...hold(0, 800, 67), ...hold(900, 800, 62)], down, TOL);
    expect(result?.hit).toBe(true);
  });

  it('usa le ultime due note se ce ne sono di più', () => {
    const samples = [...hold(0, 500, 55), ...hold(600, 800, 60), ...hold(1500, 800, 64)];
    const result = evaluateAttempt(samples, question, TOL);
    expect(result?.notes).toHaveLength(2);
    expect(result?.hit).toBe(true);
  });

  it('una sola nota: la confronta con il bersaglio a meno di ottave', () => {
    const ok = evaluateAttempt(hold(0, 800, 52), question, TOL);
    expect(ok?.kind).toBe('single');
    expect(ok?.sungSemitones).toBeNull();
    expect(ok?.hit).toBe(true);
    const wrong = evaluateAttempt(hold(0, 800, 62), question, TOL);
    expect(wrong?.hit).toBe(false);
  });

  it('una voce instabile o note brevi pesano sul punteggio', () => {
    const steady = evaluateAttempt([...hold(0, 800, 60), ...hold(900, 800, 64)], question, TOL);
    const wobbly = evaluateAttempt([...hold(0, 800, 60, 30), ...hold(900, 800, 64, 30)], question, TOL);
    const brief = evaluateAttempt([...hold(0, 300, 60), ...hold(400, 300, 64)], question, TOL);
    expect(wobbly?.score).toBeLessThan(steady?.score ?? 0);
    expect(brief?.score).toBeLessThan(steady?.score ?? 0);
  });

  it('più tolleranza, più indulgenza', () => {
    const samples = [...hold(0, 800, 60), ...hold(900, 800, 64.3)];
    const strict = evaluateAttempt(samples, question, 10)?.score ?? 0;
    const loose = evaluateAttempt(samples, question, 50)?.score ?? 0;
    expect(loose).toBeGreaterThan(strict);
  });

  it('un errore pari alla tolleranza resta riuscito se la voce è ferma', () => {
    const result = evaluateAttempt([...hold(0, 800, 60), ...hold(900, 800, 64.25)], question, TOL);
    expect(result?.score).toBeGreaterThanOrEqual(HIT_SCORE);
  });
});

describe('gradeForScore', () => {
  it('distingue riuscito, quasi e da rifare', () => {
    expect(gradeForScore(100)).toBe('hit');
    expect(gradeForScore(HIT_SCORE)).toBe('hit');
    expect(gradeForScore(HIT_SCORE - 1)).toBe('close');
    expect(gradeForScore(50)).toBe('close');
    expect(gradeForScore(10)).toBe('miss');
  });
});

describe('nearestInterval', () => {
  it('riconosce l’intervallo cantato e la direzione', () => {
    expect(nearestInterval(5.2)).toEqual({ id: 'P4', direction: 'ascending' });
    expect(nearestInterval(-3.4)).toEqual({ id: 'm3', direction: 'descending' });
    expect(nearestInterval(12)).toEqual({ id: 'P8', direction: 'ascending' });
  });

  it('null per unisono o intervalli oltre l’ottava', () => {
    expect(nearestInterval(0.2)).toBeNull();
    expect(nearestInterval(14)).toBeNull();
  });
});

describe('voiceLevel', () => {
  it('è limitato tra 0 e 1', () => {
    expect(voiceLevel(0)).toBe(0);
    expect(voiceLevel(10)).toBe(1);
    expect(voiceLevel(0.06)).toBeCloseTo(0.5, 6);
  });
});

describe('isAttemptOver', () => {
  it('non finisce senza campioni o senza note', () => {
    expect(isAttemptOver([], 5000)).toBe(false);
    expect(isAttemptOver(hold(0, 3000, null), 3000)).toBe(false);
  });

  it('finisce dopo due note e un po’ di silenzio', () => {
    const sung = [...hold(0, 700, 60), ...hold(700, 700, 64)];
    const end = 1400;
    expect(isAttemptOver([...sung, ...hold(end, END_SILENCE_MS - 100, null)], end + END_SILENCE_MS - 100)).toBe(false);
    expect(isAttemptOver([...sung, ...hold(end, END_SILENCE_MS + 100, null)], end + END_SILENCE_MS + 100)).toBe(true);
  });

  it('aspetta di più dopo una sola nota', () => {
    const sung = hold(0, 700, 60);
    const after = (ms: number) => [...sung, ...hold(700, ms, null)];
    expect(isAttemptOver(after(END_SILENCE_MS + 100), 700 + END_SILENCE_MS + 100)).toBe(false);
    expect(isAttemptOver(after(END_SILENCE_ONE_NOTE_MS + 100), 700 + END_SILENCE_ONE_NOTE_MS + 100)).toBe(true);
  });

  it('non finisce mentre si canta', () => {
    const sung = [...hold(0, 700, 60), ...hold(700, 700, 64)];
    expect(isAttemptOver(sung, 1400)).toBe(false);
  });

  it('scade dopo il tempo massimo', () => {
    expect(isAttemptOver(hold(0, 500, null), MAX_ATTEMPT_MS + 1)).toBe(true);
  });
});
