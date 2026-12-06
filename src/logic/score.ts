import type { LevelSetting } from './levels';

/**
 * Punteggio a gradi del canto: 3 = giusto al primo tentativo senza aiuti, 2 = giusto entro tre
 * tentativi senza aiuti, 1 = giusto con aiuti, 0 = non riuscito, saltato o riuscito dopo il terzo
 * tentativo (si può continuare a provare, ma il punteggio non migliora più).
 */
export type Points = 0 | 1 | 2 | 3;

export const MAX_POINTS = 3;
/** Tentativi che possono ancora dare punti. */
export const SCORED_ATTEMPTS = 3;

/** Andamento del quesito in corso. */
export interface RoundProgress {
  /** Tentativi valutati (con almeno una nota sentita). */
  attempts: number;
  /** È stato usato almeno un aiuto. */
  helped: boolean;
  /** Punti assegnati alla prima riuscita, o null finché il quesito non è riuscito. */
  points: Points | null;
}

export const EMPTY_PROGRESS: Readonly<RoundProgress> = Object.freeze({ attempts: 0, helped: false, points: null });

/** Punti di una riuscita al tentativo `attempt` (contato da 1). */
export function pointsFor(attempt: number, helped: boolean): Points {
  if (attempt > SCORED_ATTEMPTS) return 0;
  if (helped) return 1;
  return attempt === 1 ? 3 : 2;
}

/** Punti ancora ottenibili prima del prossimo tentativo. */
export function availablePoints(progress: RoundProgress): Points {
  if (progress.points !== null) return progress.points;
  return pointsFor(progress.attempts + 1, progress.helped);
}

/** Registra un tentativo valutato. Dopo la prima riuscita i tentativi non cambiano più i punti. */
export function afterAttempt(progress: RoundProgress, hit: boolean): RoundProgress {
  const attempts = progress.attempts + 1;
  if (progress.points !== null || !hit) return { ...progress, attempts };
  return { ...progress, attempts, points: pointsFor(attempts, progress.helped) };
}

/** Registra l'uso di un aiuto (ininfluente a quesito già riuscito). */
export function afterHelp(progress: RoundProgress): RoundProgress {
  return progress.points !== null || progress.helped ? progress : { ...progress, helped: true };
}

/** Punti finali del quesito quando lo si lascia. */
export function finalPoints(progress: RoundProgress): Points {
  return progress.points ?? 0;
}

/** Quesiti recenti considerati per il suggerimento di scendere di livello. */
export const STRUGGLE_WINDOW = 4;
/** Punti massimi, sugli ultimi STRUGGLE_WINDOW quesiti, sotto cui si suggerisce il livello precedente. */
export const STRUGGLE_MAX_POINTS = 3;

/** Andamento della sessione di canto, solo in memoria. */
export interface SingSession {
  /** Livello a cui si riferiscono i dati: cambiando livello si riparte da zero. */
  level: LevelSetting;
  /** Punti degli ultimi quesiti, dal più vecchio. */
  recent: Points[];
  /** Quesiti di fila con almeno 2 punti. */
  run: number;
  /** Discese sbloccate (livello 2). */
  descendingUnlocked: boolean;
}

export function newSingSession(level: LevelSetting): SingSession {
  return { level, recent: [], run: 0, descendingUnlocked: false };
}

/** Aggiorna la sessione con i punti di un quesito concluso; `unlockRun` riuscite di fila sbloccano le discese. */
export function recordSingRound(session: SingSession, level: LevelSetting, points: Points, unlockRun: number): SingSession {
  const base = session.level === level ? session : newSingSession(level);
  const run = points >= 2 ? base.run + 1 : 0;
  return {
    level,
    recent: [...base.recent, points].slice(-STRUGGLE_WINDOW),
    run,
    descendingUnlocked: base.descendingUnlocked || run >= unlockRun,
  };
}

/** Sugli ultimi quesiti del livello i punti sono pochi: si propone con garbo il livello precedente. */
export function isStruggling(session: SingSession, level: LevelSetting): boolean {
  if (session.level !== level || session.recent.length < STRUGGLE_WINDOW) return false;
  return session.recent.reduce<number>((sum, p) => sum + p, 0) <= STRUGGLE_MAX_POINTS;
}

/** "Resta qui": il suggerimento sparisce e si ricomincia a contare. */
export function dismissStruggle(session: SingSession): SingSession {
  return { ...session, recent: [] };
}
