/** Imperative side of `HoldRing` (in `SingFeedback.tsx`): its value is written per audio frame, not rendered. */

/** The hold ring's stroke is measured in percent (`pathLength`), like its `aria-valuenow`. */
export const HOLD_RING_LENGTH = 100;

/**
 * Writes the hold progress (0–1) as a percentage. Reserve 100 for a completed hold so rounding
 * cannot fill the ring before the singing attempt reaches NOTE_HOLD_MS.
 */
export function setHoldRing(el: SVGSVGElement | null, progress: number): void {
  if (!el) return;
  const percent = progress >= 1
    ? HOLD_RING_LENGTH
    : Math.min(HOLD_RING_LENGTH - 1, Math.round(Math.max(0, progress) * HOLD_RING_LENGTH));
  const value = String(percent);
  if (el.getAttribute('aria-valuenow') === value) return;
  el.setAttribute('aria-valuenow', value);
  const arc = el.querySelector('circle');
  arc?.setAttribute('stroke-dashoffset', String(HOLD_RING_LENGTH - percent));
  // Round caps close the full ring without a seam, but would draw a dot at 0: hidden then.
  arc?.setAttribute('stroke-opacity', percent === 0 ? '0' : '1');
}
