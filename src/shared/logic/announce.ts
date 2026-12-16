/** Screen readers: live pitch feedback (tuner, singing guide) is announced at most this often (ms). */
export const ANNOUNCE_MS = 1000;

/** The last live announcement: its text and when it was made (ms). */
export interface Announcement {
  label: string;
  at: number;
}

export const NO_ANNOUNCEMENT: Readonly<Announcement> = Object.freeze({ label: '', at: Number.NEGATIVE_INFINITY });

/**
 * Live feedback for screen readers: `label` is announced when it differs from the last announcement
 * and at least ANNOUNCE_MS have passed since it. Returns the new announcement, or null to stay quiet.
 */
export function nextAnnouncement(last: Announcement, label: string, time: number): Announcement | null {
  return label !== last.label && time - last.at >= ANNOUNCE_MS ? { label, at: time } : null;
}
