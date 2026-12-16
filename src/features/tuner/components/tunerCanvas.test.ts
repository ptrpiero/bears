import { expect, it, vi } from 'vitest';
import { pushTrail, TUNER_TRAIL_MS } from '../../../core/singing/logic/tuner';
import { createTrailPainter } from './tunerCanvas';

function painter() {
  const context = {
    canvas: { width: 320, height: 180 } as HTMLCanvasElement,
    clearRect: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 0,
    lineCap: 'butt' as const,
    lineJoin: 'miter' as const,
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  };
  return { context, ...createTrailPainter(context) };
}

const colour = () => '#d27004';

it('does not paint or erase a clean canvas during silence', () => {
  const { context, paint, clear } = painter();
  const silence = pushTrail([], null, 0);
  expect(paint([], 10, 1, colour)).toBe(false);
  expect(paint(silence, 20, 1, colour)).toBe(false);
  clear();
  expect(context.clearRect).not.toHaveBeenCalled();
  expect(context.stroke).not.toHaveBeenCalled();
  expect(context.fill).not.toHaveBeenCalled();
});

it('paints a scrolling line once per changed frame and clears it once when it leaves the lane', () => {
  const { context, paint, clear } = painter();
  const line = pushTrail(pushTrail([], 60, 0), 60.2, 50);
  expect(paint(line, 50, 1, colour)).toBe(true);
  expect(paint(line, 50, 1, colour)).toBe(true);
  expect(context.stroke).toHaveBeenCalledTimes(1);
  expect(context.clearRect).not.toHaveBeenCalled();
  paint(line, 100, 1, colour);
  expect(context.stroke).toHaveBeenCalledTimes(2);
  expect(context.clearRect).toHaveBeenCalledTimes(1);

  expect(paint(line, TUNER_TRAIL_MS + 100, 1, colour)).toBe(false);
  clear();
  expect(context.clearRect).toHaveBeenCalledTimes(2);
  expect(context.stroke).toHaveBeenCalledTimes(2);
});

it('treats a resized backing buffer as already clear', () => {
  const { context, reset, paint } = painter();
  const trail = pushTrail([], 60, 50);
  paint(trail, 50, 1, colour);
  expect(context.fill).toHaveBeenCalledTimes(1);
  context.canvas.width = 640;
  reset();
  paint(trail, 50, 2, colour);
  expect(context.fill).toHaveBeenCalledTimes(2);
  expect(context.clearRect).not.toHaveBeenCalled();
});
