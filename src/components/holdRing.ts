/** Imperative side of `HoldRing` (in `SingFeedback.tsx`): its value is written per audio frame, not rendered. */

/** The hold ring's stroke is measured in percent (`pathLength`), like its `aria-valuenow`. */
export const HOLD_RING_LENGTH = 100;

/** Writes the hold progress (0–1) into a `HoldRing`, touching the DOM only when the percentage changes. */
export function setHoldRing(el: SVGSVGElement | null, progress: number): void {
  if (!el) return;
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * HOLD_RING_LENGTH);
  const value = String(percent);
  if (el.getAttribute('aria-valuenow') === value) return;
  el.setAttribute('aria-valuenow', value);
  const arc = el.querySelector('circle');
  arc?.setAttribute('stroke-dashoffset', String(HOLD_RING_LENGTH - percent));
  // Round caps close the full ring without a seam, but would draw a dot at 0: hidden then.
  arc?.setAttribute('stroke-opacity', percent === 0 ? '0' : '1');
}
