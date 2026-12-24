/**
 * How an exercise of Voice grows with the player: after `OFFER_DAYS` successful days at a level, not necessarily in a row,
 * the next one is offered; the player takes it (`moveTo`) or stays (`stay`), and either way the count starts again. Never
 * an offer to go down. Pure, and tied to no exercise: the levels are Hold's goals or the kinds of arpeggio, in order.
 * Every change returns the same object when there is nothing to save.
 */
import type { Growth, VoiceData } from './data';
import { TURNS } from './flow';

/** Turns landed in one run, out of its `TURNS`, that make the day successful. */
const SUCCESS_TURNS = 2;
/** Successful days before an offer. */
const OFFER_DAYS = 2;

const nextLevel = <L>({ level }: Growth<L>, levels: readonly L[]): L | null => levels[levels.indexOf(level) + 1] ?? null;

/** The level to offer now, or null. */
export function offered<L>(growth: Growth<L>, levels: readonly L[]): L | null {
  return growth.successDays.length >= OFFER_DAYS ? nextLevel(growth, levels) : null;
}

/** Whether any run of three turns has enough of them landed. An exercise that went on is several runs, never added up. */
const succeeded = (landed: readonly boolean[]): boolean =>
  landed.some((_, i) => i % TURNS === 0 && landed.slice(i, i + TURNS).filter(Boolean).length >= SUCCESS_TURNS);

/** An exercise that reached its ending on `day`. `landed`: per turn. After the last level nothing is counted. */
export function afterRun<L>(growth: Growth<L>, levels: readonly L[], landed: readonly boolean[], day: string): Growth<L> {
  const { successDays, stayedOn } = growth;
  const counts = succeeded(landed) && nextLevel(growth, levels) !== null;
  return !counts || day === stayedOn || successDays.includes(day) ? growth : { ...growth, successDays: [...successDays, day] };
}

/** An offer accepted, or a level chosen by hand. */
export function moveTo<L>(growth: Growth<L>, level: L): Growth<L> {
  return level === growth.level ? growth : { level, successDays: [], stayedOn: null };
}

/** "Stay here": no offer until as many successful days more. */
export function stay<L>(growth: Growth<L>): Growth<L> {
  return { ...growth, successDays: [], stayedOn: growth.successDays.at(-1) ?? growth.stayedOn };
}

/** The exercises that grow: the names of their `Growth` in Voice's data. */
type Growing = 'hold' | 'arpeggio';

/** A change of the growth of one exercise as a change of Voice's data, for `store.update`. */
export function changeGrowth<K extends Growing>(exercise: K, change: (growth: VoiceData[K]) => VoiceData[K]): (data: VoiceData) => VoiceData {
  return (data) => {
    const growth = change(data[exercise]);
    return growth === data[exercise] ? data : { ...data, [exercise]: growth };
  };
}
