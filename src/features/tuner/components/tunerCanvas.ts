import { trailSegments, TUNER_TRAIL_MS, type TrailSample } from '../../../core/singing/logic/tuner';

/** Distance of the voice dot from the right edge of the chart, in CSS pixels. */
export const TUNER_HEAD_PX = 28;

type TrailContext = Pick<CanvasRenderingContext2D,
  'canvas' | 'clearRect' | 'createLinearGradient' | 'strokeStyle' | 'fillStyle' | 'lineWidth' |
  'lineCap' | 'lineJoin' | 'beginPath' | 'arc' | 'fill' | 'moveTo' | 'lineTo' | 'stroke'
>;

function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return color;
  const n = Number.parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Tracks whether there is anything to erase. The caller owns sizing and the animation loop. */
export function createTrailPainter(ctx: TrailContext) {
  let previous: { trail: readonly TrailSample[]; now: number; colour: string; dpr: number } | null = null;

  function reset(): void {
    previous = null;
  }

  function clear(): void {
    if (previous) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    reset();
  }

  /** Returns true while the trail still has pixels moving through the lane. */
  function paint(trail: readonly TrailSample[], now: number, dpr: number, readColour: () => string): boolean {
    const { width, height } = ctx.canvas;
    const head = width - TUNER_HEAD_PX * dpr;
    // Allow for the radius of a dot or rounded line cap passing the left edge.
    let last: TrailSample | undefined;
    for (let i = trail.length - 1; i >= 0; i--) {
      const sample = trail[i];
      if (sample && sample.note !== null) {
        last = sample;
        break;
      }
    }
    if (!last || head <= 0 || height === 0 || now - last.time > TUNER_TRAIL_MS * (1 + 1.5 * dpr / head)) {
      clear();
      return false;
    }
    const colour = readColour();
    if (previous?.trail === trail && previous.now === now && previous.colour === colour && previous.dpr === dpr) return true;
    clear();

    const gradient = ctx.createLinearGradient(0, 0, head, 0);
    gradient.addColorStop(0, withAlpha(colour, 0));
    gradient.addColorStop(0.5, withAlpha(colour, 0.45));
    gradient.addColorStop(1, withAlpha(colour, 1));
    ctx.strokeStyle = gradient;
    ctx.fillStyle = gradient;
    ctx.lineWidth = 3 * dpr;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const line of trailSegments(trail, now)) {
      const first = line[0];
      if (!first) continue;
      ctx.beginPath();
      if (line.length === 1) {
        ctx.arc(first.x * head, (1 - first.y) * height, 1.5 * dpr, 0, 2 * Math.PI);
        ctx.fill();
        continue;
      }
      ctx.moveTo(first.x * head, (1 - first.y) * height);
      for (const point of line.slice(1)) ctx.lineTo(point.x * head, (1 - point.y) * height);
      ctx.stroke();
    }
    previous = { trail, now, colour, dpr };
    return true;
  }

  return { clear, paint, reset };
}

/** Observes layout separately from painting, and runs at most one frame while a trail is visible. */
export function watchTunerCanvas(canvas: HTMLCanvasElement, readTrail: () => readonly TrailSample[]) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const painter = createTrailPainter(context);
  let frame: number | undefined;
  let dpr = 1;
  let colour = '';
  let colourAt = -Infinity;

  function draw(now: number): void {
    frame = undefined;
    const visible = painter.paint(readTrail(), now, dpr, () => {
      if (now - colourAt > 1000) {
        colour = getComputedStyle(canvas).getPropertyValue('--secondary').trim() || '#d27004';
        colourAt = now;
      }
      return colour;
    });
    if (visible) invalidate();
  }

  function invalidate(): void {
    if (frame === undefined) frame = requestAnimationFrame(draw);
  }

  function resize(): void {
    dpr = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      painter.reset(); // Setting dimensions clears the backing pixels.
    }
    invalidate();
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(canvas);
  window.addEventListener('resize', resize);
  resize();

  return {
    invalidate,
    dispose() {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      if (frame !== undefined) cancelAnimationFrame(frame);
      painter.clear();
    },
  };
}
