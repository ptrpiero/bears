/** Voice's own `localStorage` key, on the shared `versionedStore`: the other keys are never touched. */
import { versionedStore, type StorageLike } from '../../core/storage/storage';
import { emptyVoiceData, sanitizeVoiceData, type VoiceData } from './logic/data';

/** The old app prefix is kept on purpose, as for the other keys. */
export const VOICE_KEY = 'ear-training-intervalli:voice';
export const VOICE_VERSION = 1;

const voiceStore = versionedStore<VoiceData>({
  key: VOICE_KEY,
  version: VOICE_VERSION,
  migrations: {},
  keepNewer: true,
  read: (stored) => stored.data,
  write: (data) => ({ data }),
  sanitize: sanitizeVoiceData,
  empty: emptyVoiceData,
});

/** Never throws: no storage, invalid JSON or an unknown or newer version give empty data. */
export function loadVoice(storage?: StorageLike | null): VoiceData {
  return voiceStore.load(storage);
}

/** False when nothing was saved: storage missing, full or blocked, or holding a newer version's data. */
export function saveVoice(data: VoiceData, storage?: StorageLike | null): boolean {
  return voiceStore.save(data, storage);
}
