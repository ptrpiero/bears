import { describe, expect, it } from 'vitest';
import { ANNOUNCE_MS, nextAnnouncement, NO_ANNOUNCEMENT } from './announce';

describe('nextAnnouncement', () => {
  it('announces the first label at once', () => {
    expect(nextAnnouncement(NO_ANNOUNCEMENT, 'A 4, in tune', 0)).toEqual({ label: 'A 4, in tune', at: 0 });
  });

  it('stays quiet while the label does not change, however long', () => {
    const last = { label: 'Higher', at: 0 };
    expect(nextAnnouncement(last, 'Higher', 10 * ANNOUNCE_MS)).toBeNull();
  });

  it('a new label waits ANNOUNCE_MS from the last announcement', () => {
    const last = { label: 'Higher', at: 1000 };
    expect(nextAnnouncement(last, 'In tune', 1000 + ANNOUNCE_MS - 1)).toBeNull();
    expect(nextAnnouncement(last, 'In tune', 1000 + ANNOUNCE_MS)).toEqual({ label: 'In tune', at: 1000 + ANNOUNCE_MS });
  });
});
