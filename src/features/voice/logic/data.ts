/**
 * What Voice remembers on its own (storage key `ear-training-intervalli:voice`, v1). The range itself is in the shared
 * settings; `voiceSet` there can be true for the default Soprano nobody chose, so Voice keeps its own answer.
 *
 * - `rangeAnswered`: the range question was answered in Voice.
 *
 * Validated field by field. A later field is added without a version bump: `sanitizeVoiceData` gives it its default.
 */
export interface VoiceData {
  rangeAnswered: boolean;
}

export function emptyVoiceData(): VoiceData {
  return { rangeAnswered: false };
}

export function sanitizeVoiceData(raw: unknown): VoiceData {
  const data = (raw ?? {}) as Partial<Record<keyof VoiceData, unknown>>;
  return { rangeAnswered: data.rangeAnswered === true };
}

/** The same object when it was answered already: nothing to save. */
export function answerRange(data: VoiceData): VoiceData {
  return data.rangeAnswered ? data : { ...data, rangeAnswered: true };
}
