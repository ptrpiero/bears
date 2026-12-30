/**
 * How an exercise of Voice grows with the player: after `OFFER_DAYS` successful days at one rung of its ladder, not
 * necessarily in a row, the next one is offered; the player takes it (`moveTo`) or stays (`stay`), and either way the count
 * starts again. Never an offer to go down. Pure, and tied to no exercise: a ladder is Hold's goals or the levels of
 * Arpeggios or Leaps that suit the player's range (`climbable` in `levels.ts`), in order. While `current` is not on it, another one is being sung:
 * nothing is counted or offered. Every change returns the same object when there is nothing to save.
 */
import type { Growth, VoiceData } from './data';
import { TURNS } from './flow';
import type { ExerciseId } from './today';

/** The exercises that grow. */
type GrowingId = Extract<ExerciseId, keyof VoiceData>;

/** Turns landed in one run, out of its `TURNS`, that make the day successful. */
const SUCCESS_TURNS = 2;
/** Successful days before an offer. */
const OFFER_DAYS = 2;

const following = <L>({ current }: Growth<L>, ladder: readonly L[]): L | null =>
  (ladder.includes(current) ? ladder[ladder.indexOf(current) + 1] ?? null : null);

/** The goal or level to offer now, or null. */
export function offered<L>(growth: Growth<L>, ladder: readonly L[]): L | null {
  return growth.successDays.length >= OFFER_DAYS ? following(growth, ladder) : null;
}

/** Whether any run of three turns has enough of them landed. An exercise that went on is several runs, never added up. */
const succeeded = (landed: readonly boolean[]): boolean =>
  landed.some((_, i) => i % TURNS === 0 && landed.slice(i, i + TURNS).filter(Boolean).length >= SUCCESS_TURNS);

/** An exercise that reached its ending on `day`. `landed`: per turn. At the top of the ladder nothing is counted. */
export function afterRun<L>(growth: Growth<L>, ladder: readonly L[], landed: readonly boolean[], day: string): Growth<L> {
  const { successDays, stayedOn } = growth;
  const counts = succeeded(landed) && following(growth, ladder) !== null;
  return !counts || day === stayedOn || successDays.includes(day) ? growth : { ...growth, successDays: [...successDays, day] };
}

/** An offer accepted, or a choice made by hand. */
export function moveTo<L>(growth: Growth<L>, next: L): Growth<L> {
  return next === growth.current ? growth : { current: next, successDays: [], stayedOn: null };
}

/** "Stay here": no offer until as many successful days more. */
export function stay<L>(growth: Growth<L>): Growth<L> {
  return { ...growth, successDays: [], stayedOn: growth.successDays.at(-1) ?? growth.stayedOn };
}

/** A change of the growth of one exercise as a change of Voice's data, for `store.update`. */
export function changeGrowth<K extends GrowingId>(exercise: K, change: (growth: VoiceData[K]) => VoiceData[K]): (data: VoiceData) => VoiceData {
  return (data) => {
    const growth = change(data[exercise]);
    return growth === data[exercise] ? data : { ...data, [exercise]: growth };
  };
}
