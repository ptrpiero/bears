/**
 * Entry of Voice for App.tsx: the static imports only. The views (`VoiceHome`, `RangeQuestion`) are loaded lazily by their
 * own dynamic imports and must not be re-exported here.
 */
export { useRangeQuestion } from './app/useRangeQuestion';
export { useVoiceStore, type VoiceStore } from './app/useVoiceStore';
export { answerRange } from './logic/data';
export { voiceRange } from './logic/range';
