import { describe, expect, it } from 'vitest';
import {
  END_SILENCE_MS,
  END_SILENCE_ONE_NOTE_MS,
  evaluateAttempt,
  isAttemptOver,
  MAX_ATTEMPT_MS,
  segmentNotes,
  gradeForError,
  nearestInterval,
  pickNotes,
  targetOffset,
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

  it('ignora un rumore prima della partenza', () => {
    const samples = [...hold(0, 500, 55), ...hold(600, 800, 60), ...hold(1500, 800, 64)];
    const result = evaluateAttempt(samples, question, TOL);
    expect(result?.notes.map((n) => n.midi)).toEqual([60, 64]);
    expect(result?.hit).toBe(true);
  });

  it('un arrivo sbagliato poi corretto conta la correzione', () => {
    // Regressione: prima si valutavano le ultime due note (65 → 64), cioè un semitono discendente.
    const samples = [...hold(0, 800, 60), ...hold(900, 600, 65), ...hold(1600, 800, 64)];
    const result = evaluateAttempt(samples, question, TOL);
    expect(result?.sungSemitones).toBeCloseTo(4, 6);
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

  it('più tolleranza, più indulgenza', () => {
    const samples = [...hold(0, 800, 60), ...hold(900, 800, 64.3)];
    expect(evaluateAttempt(samples, question, 10)?.hit).toBe(false);
    expect(evaluateAttempt(samples, question, 50)?.hit).toBe(true);
  });

  it('un errore entro la tolleranza è riuscito anche con voce mossa e note brevi', () => {
    // Regressione: stabilità e durata pesavano sul punteggio e un errore pari alla tolleranza dava "quasi".
    const samples = [...hold(0, 300, 60, 30), ...hold(400, 300, 64.25, 30)];
    const result = evaluateAttempt(samples, question, TOL);
    expect(result?.grade).toBe('hit');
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

describe('pickNotes', () => {
  const note = (midi: number) => ({ start: 0, end: 500, midi });
  it('null con meno di due note', () => {
    expect(pickNotes([], 60)).toBeNull();
    expect(pickNotes([note(60)], 60)).toBeNull();
  });

  it('arrivo = ultima nota, partenza = la più vicina al riferimento a meno di ottave', () => {
    expect(pickNotes([note(60), note(64)], 60)?.map((n) => n.midi)).toEqual([60, 64]);
    expect(pickNotes([note(57), note(48.2), note(52)], 60)?.map((n) => n.midi)).toEqual([48.2, 52]);
    // L'ultima nota non può fare da partenza anche se è la più vicina.
    expect(pickNotes([note(55), note(60)], 60)?.map((n) => n.midi)).toEqual([55, 60]);
  });
});

describe('targetOffset', () => {
  it('nessuna indicazione se riuscito', () => {
    expect(targetOffset({ hit: true, kind: 'interval', errorCents: 20 }, 'ascending')).toBeNull();
  });

  it('intervallo: largo in salita o stretto in discesa → arrivo alto', () => {
    expect(targetOffset({ hit: false, kind: 'interval', errorCents: 40 }, 'ascending')).toBe('high');
    expect(targetOffset({ hit: false, kind: 'interval', errorCents: -40 }, 'ascending')).toBe('low');
    expect(targetOffset({ hit: false, kind: 'interval', errorCents: -40 }, 'descending')).toBe('high');
    expect(targetOffset({ hit: false, kind: 'interval', errorCents: 40 }, 'descending')).toBe('low');
  });

  it('una sola nota: il segno è già rispetto al bersaglio', () => {
    expect(targetOffset({ hit: false, kind: 'single', errorCents: 40 }, 'descending')).toBe('high');
    expect(targetOffset({ hit: false, kind: 'single', errorCents: -40 }, 'ascending')).toBe('low');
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
