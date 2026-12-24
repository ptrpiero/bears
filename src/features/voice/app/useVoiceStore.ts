/** Voice's own data in React state: loaded once, saved on every change. */
import { useEffect, useState } from 'react';
import type { VoiceData } from '../logic/data';
import { loadVoice, saveVoice } from '../storage';

export interface VoiceStore {
  data: VoiceData;
  /** Applies a change of `logic/data.ts`. Stable. */
  update: (change: (data: VoiceData) => VoiceData) => void;
}

/**
 * Nothing is written before the first change, so users who never open Voice get no key. The result of each save goes to
 * `onSaved` (the shared `useSaveNotice().checkSaved`). Pass a stable function.
 */
export function useVoiceStore(onSaved: (saved: boolean) => void): VoiceStore {
  const [loaded] = useState<VoiceData>(loadVoice);
  const [data, update] = useState<VoiceData>(loaded);

  useEffect(() => {
    if (data !== loaded) onSaved(saveVoice(data));
  }, [data, loaded, onSaved]);

  return { data, update };
}
