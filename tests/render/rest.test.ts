import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/** A screen of 240 Hz. */
const FRAME = 1000 / 240;
let input: Map<string, () => void>;
let restWhenStill: () => void;
let native = 0;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  input = new Map();
  native = 0;
  let id = 0;
  const gone = new Set<number>();
  vi.stubGlobal('window', {
    requestAnimationFrame: (f: FrameRequestCallback) => {
      const n = ++id;
      native++;
      setTimeout(() => !gone.has(n) && f(performance.now()), FRAME);
      return n;
    },
    cancelAnimationFrame: (n: number) => gone.add(n),
    addEventListener: (type: string, f: () => void) => input.set(type, f),
  });
  ({ restWhenStill } = await import('../../src/render/rest'));
  restWhenStill();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const loop = () => {
  const at: number[] = [];
  const tick = (now: number) => {
    at.push(now);
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
  return at;
};

it('draws every second frame of a very fast screen, then naps', () => {
  const at = loop();
  vi.advanceTimersByTime(1000);
  expect(at.length).toBeGreaterThan(110);
  expect(at.length).toBeLessThanOrEqual(130);
  vi.advanceTimersByTime(2000);
  at.length = native = 0;
  vi.advanceTimersByTime(1000);
  expect(at.length).toBeLessThanOrEqual(20);
  expect(at.length).toBeGreaterThan(15);
  expect(native).toBeLessThan(25);
});

it('wakes at once when somebody moves the mouse', () => {
  const at = loop();
  vi.advanceTimersByTime(4000);
  at.length = 0;
  input.get('pointermove')!();
  vi.advanceTimersByTime(2 * FRAME + 1);
  expect(at.length).toBe(1);
  vi.advanceTimersByTime(200);
  expect(at.length).toBeGreaterThan(20);
});

it('can take a frame back', () => {
  const f = vi.fn();
  window.cancelAnimationFrame(window.requestAnimationFrame(f));
  vi.advanceTimersByTime(100);
  expect(f).not.toHaveBeenCalled();
});
