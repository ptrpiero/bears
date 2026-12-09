/** Web Audio helpers shared by the playback engine and the microphone. */

type AudioContextCtor = typeof AudioContext;

interface AudioSessionLike {
  type: string;
}

/** The AudioContext constructor (`webkitAudioContext` on older Safari), or null without Web Audio. */
export function getAudioContextCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

/**
 * Safari 16.4+ (`navigator.audioSession`): "playback" makes Web Audio ignore the iOS silent switch;
 * recording and playing together needs "play-and-record". Other browsers do not have the property.
 */
export function setAudioSession(type: 'play-and-record' | 'playback'): void {
  try {
    const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
    if (nav.audioSession && nav.audioSession.type !== type) nav.audioSession.type = type;
  } catch {
    // not supported: nothing to do
  }
}
