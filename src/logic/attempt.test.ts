import { describe, expect, it } from 'vitest';
import {
  END_SILENCE_MS,
  evaluateAttempt,
  GAUGE_TOLERANCES,
  gaugePosition,
  GUIDE_RANGE_CENTS,
  guideCents,
  guidePosition,
  isAttemptOver,
  MAX_ATTEMPT_MS,
  segmentNotes,
  gradeForError,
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

const TARGET = 64; // terza maggiore su da Do4: si canta solo il Mi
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
    expect(evaluateAttempt([], TARGET, TOL)).toBeNull();
    expect(evaluateAttempt(hold(0, 1000, null), TARGET, TOL)).toBeNull();
  });

  it('confronta la nota cantata con la nota d’arrivo', () => {
    const result = evaluateAttempt(hold(0, 800, 64.1), TARGET, TOL);
    expect(result?.errorCents).toBeCloseTo(10, 6);
    expect(result?.grade).toBe('hit');
    expect(result?.hit).toBe(true);
    expect(result?.foldedMidi).toBeCloseTo(64.1, 6);
  });

  it('l’ottava non conta', () => {
    const low = evaluateAttempt(hold(0, 800, 52), TARGET, TOL);
    expect(low?.hit).toBe(true);
    expect(low?.note.midi).toBeCloseTo(52, 6);
    expect(low?.foldedMidi).toBeCloseTo(64, 6);
    expect(evaluateAttempt(hold(0, 800, 76.2), TARGET, TOL)?.hit).toBe(true);
  });

  it('nota sbagliata → non riuscito, con il segno dello scarto', () => {
    const high = evaluateAttempt(hold(0, 800, 65), TARGET, TOL);
    expect(high?.errorCents).toBeCloseTo(100, 6);
    expect(high?.hit).toBe(false);
    expect(high?.grade).toBe('miss');
    const flat = evaluateAttempt(hold(0, 800, 63.6), TARGET, TOL);
    expect(flat?.errorCents).toBeCloseTo(-40, 6);
    expect(flat?.grade).toBe('close');
  });

  it('la nota di partenza cantata prima viene ignorata', () => {
    const samples = [...hold(0, 800, 60), ...hold(900, 800, 64)];
    const result = evaluateAttempt(samples, TARGET, TOL);
    expect(result?.note.midi).toBeCloseTo(64, 6);
    expect(result?.hit).toBe(true);
  });

  it('un arrivo sbagliato poi corretto conta la correzione', () => {
    const samples = [...hold(0, 600, 65), ...hold(700, 800, 64)];
    expect(evaluateAttempt(samples, TARGET, TOL)?.hit).toBe(true);
  });

  it('cantare solo la partenza non basta', () => {
    expect(evaluateAttempt(hold(0, 800, 60), TARGET, TOL)?.hit).toBe(false);
  });

  it('unisono: la nota d’arrivo coincide con la partenza', () => {
    expect(evaluateAttempt(hold(0, 800, 48), 60, TOL)?.hit).toBe(true);
  });

  it('più tolleranza, più indulgenza', () => {
    const samples = hold(0, 800, 64.3);
    expect(evaluateAttempt(samples, TARGET, 10)?.hit).toBe(false);
    expect(evaluateAttempt(samples, TARGET, 50)?.hit).toBe(true);
  });

  it('un errore entro la tolleranza è riuscito anche con voce mossa e nota breve', () => {
    expect(evaluateAttempt(hold(0, 300, 64.25, 30), TARGET, TOL)?.grade).toBe('hit');
  });
});

describe('guidePosition', () => {
  it('nota d’arrivo al centro, in qualsiasi ottava', () => {
    expect(guidePosition(64, 64)).toBeCloseTo(0.5, 6);
    expect(guidePosition(52, 64)).toBeCloseTo(0.5, 6);
    expect(guidePosition(76, 64)).toBeCloseTo(0.5, 6);
  });

  it('sopra in alto, sotto in basso', () => {
    expect(guidePosition(65, 64)).toBeCloseTo(0.5 + 100 / (2 * GUIDE_RANGE_CENTS), 6);
    expect(guidePosition(51, 64)).toBeCloseTo(0.5 - 100 / (2 * GUIDE_RANGE_CENTS), 6);
  });

  it('oltre la corsia resta al bordo', () => {
    expect(guidePosition(69, 64)).toBe(1);
    expect(guidePosition(59.5, 64)).toBe(0);
  });
});

describe('guideCents', () => {
  it('gives back the folded error of a position inside the lane', () => {
    for (const sung of [61.5, 63.8, 64, 64.25, 66.9, 52.3, 76.6]) {
      const folded = ((((sung - 64) * 100 + 600) % 1200) + 1200) % 1200 - 600;
      expect(guideCents(guidePosition(sung, 64))).toBeCloseTo(folded, 6);
    }
  });

  it('is clamped to the range at the edges', () => {
    expect(guideCents(guidePosition(69, 64))).toBe(GUIDE_RANGE_CENTS);
    expect(guideCents(guidePosition(59.5, 64))).toBe(-GUIDE_RANGE_CENTS);
  });
});

describe('gradeForError', () => {
  it('distingue riuscito, quasi e da rifare in base alla tolleranza', () => {
    expect(gradeForError(0, 25)).toBe('hit');
    expect(gradeForError(-25, 25)).toBe('hit');
    expect(gradeForError(26, 25)).toBe('close');
    expect(gradeForError(-50, 25)).toBe('close');
    expect(gradeForError(51, 25)).toBe('miss');
  });
});

describe('gaugePosition', () => {
  it('nota giusta al centro, la tolleranza in proporzione, i bordi oltre', () => {
    expect(gaugePosition(0, 25)).toBe(0.5);
    expect(gaugePosition(25, 25)).toBeCloseTo(0.5 + 1 / (2 * GAUGE_TOLERANCES), 6);
    expect(gaugePosition(-25, 25)).toBeCloseTo(0.5 - 1 / (2 * GAUGE_TOLERANCES), 6);
    expect(gaugePosition(600, 25)).toBe(1);
    expect(gaugePosition(-600, 25)).toBe(0);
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

  it('finisce dopo una nota e un po’ di silenzio', () => {
    const sung = hold(0, 700, 64);
    const after = (ms: number) => [...sung, ...hold(700, ms, null)];
    expect(isAttemptOver(after(END_SILENCE_MS - 100), 700 + END_SILENCE_MS - 100)).toBe(false);
    expect(isAttemptOver(after(END_SILENCE_MS + 100), 700 + END_SILENCE_MS + 100)).toBe(true);
  });

  it('non finisce mentre si canta', () => {
    expect(isAttemptOver([...hold(0, 700, 60), ...hold(700, 700, 64)], 1400)).toBe(false);
  });

  it('scade dopo il tempo massimo', () => {
    expect(isAttemptOver(hold(0, 500, null), MAX_ATTEMPT_MS + 1)).toBe(true);
  });
});
