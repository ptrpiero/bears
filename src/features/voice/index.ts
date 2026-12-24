/**
 * Entry of Voice for App.tsx: the static imports only. The views (`VoiceHome`, `RangeQuestion`, `VoiceScreen`) are loaded lazily by their
 * own dynamic imports and must not be re-exported here.
 */
export { useRangeQuestion } from './app/useRangeQuestion';
export { useVoiceScreen } from './app/useVoiceScreen';
export { useVoiceStore, type VoiceStore } from './app/useVoiceStore';
export { answerRange, hasProgress, resetProgress } from './logic/data';
export { voiceRange } from './logic/range';
