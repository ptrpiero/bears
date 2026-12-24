/** Helpers of Voice's flow tests: the app on the Voice page, and a turn on the fake clock from its tap to its result. */
import { act, screen } from '@testing-library/react';
import { expect } from 'vitest';
import type { Settings } from '../core/settings/logic/settings';
import type { VoiceData } from '../features/voice/logic/data';
import { LOST_MS, TICK_MS } from '../features/voice/logic/clock';
import { BREATHE_MS } from '../features/voice/logic/flow';
import { renderApp, swipeTo } from './app';
import { en } from './i18n';
import { FRAME_MS, mic } from './mic';
import { seedSettings, seedVoice } from './seed';

export type User = ReturnType<typeof renderApp>['user'];

export const button = (name: string) => screen.getByRole('button', { name });
export const noButton = (name: string) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
/** What the card of an exercise announces: the last status region, after those of the "?" bubble and of a problem. */
export const announcement = () => screen.getAllByRole('status').at(-1)!;
export const said = (text: string) => expect(announcement()).toHaveTextContent(text);

/** The Voice page of a tenor who answered the range question. */
export function openVoicePage(data: Partial<VoiceData> = {}, settings: Partial<Settings> = {}): User {
  seedSettings({ voices: ['T'], voiceSet: true, ...settings });
  seedVoice({ rangeAnswered: true, ...data });
  const { user } = renderApp();
  swipeTo(1);
  return user;
}

/** The schedule of a sound is a promise. */
export const settle = () => act(async () => undefined);

/** From the tap that starts a turn to Breathe in. */
export async function toBreathe(): Promise<void> {
  await settle();
  said(en['voice.listen']);
  mic.hold(null, 2 * FRAME_MS);
  said(en['voice.breathe']);
}
/** From the tap that starts a turn to the player's part. */
export async function toMyTurn(): Promise<void> {
  await toBreathe();
  mic.hold(null, BREATHE_MS);
  said(en['voice.turn']);
}
/** Starts a turn with the button `name`, sings it with `sing` and gets `result`. */
export async function land(user: User, name: string, sing: () => void, result: string): Promise<void> {
  await user.click(button(name));
  await toMyTurn();
  sing();
  said(result);
}

/** A call takes the microphone with the page still visible: its frames stop, its status does not change, and time goes by. */
export async function loseFrames(ms = LOST_MS + 2 * TICK_MS): Promise<void> {
  await act(async () => {
    for (let gone = 0; gone < ms; gone += TICK_MS) {
      mic.advance(TICK_MS);
      // The app's own tick is real.
      await new Promise((resolve) => setTimeout(resolve, TICK_MS));
    }
  });
}
