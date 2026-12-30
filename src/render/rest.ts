/**
 * Lets the page rest while nothing on it moves. Every puzzle runs a loop on `requestAnimationFrame`, which keeps the
 * processor from sleeping for as long as the page is open, up to 240 times a second. Once the stage is created:
 *
 *  - after a moment in which nothing was drawn and nobody touched anything, frames come only every `NAP_MS`. Any input
 *    wakes the page at once, so nothing is seen of it;
 *  - a screen that is faster than any eye (200 Hz and more) gets every second frame.
 */
const REST_AFTER_MS = 400;
const NAP_MS = 50;
/** Less than the frame of a 165 Hz screen, more than that of a 200 Hz screen. */
const LEAST_GAP_MS = 5.5;
const INPUT = ['pointermove', 'pointerdown', 'pointerup', 'pointerover', 'wheel', 'keydown', 'click', 'input', 'focusin', 'resize', 'pageshow', 'touchstart', 'touchmove'] as const;

/** Something moves: frames come as fast as they can for a while. */
export let stirring: () => void = () => {};

let resting = false;
export function restWhenStill(): void {
  if (resting) return;
  resting = true;
  const frame = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  let waiting = new Map<number, FrameRequestCallback>();
  // Apart from the browser's own numbers, which cancelAnimationFrame may still get.
  let next = 1e9;
  let last = -Infinity;
  let awakeUntil = performance.now() + 2000;
  let asked = false;
  let nap: ReturnType<typeof setTimeout> | null = null;

  const run = (now: number) => {
    if (now - last < LEAST_GAP_MS) return void frame(run);
    last = now;
    asked = false;
    const due = waiting;
    waiting = new Map();
    for (const [, callback] of due) {
      try {
        callback(now);
      } catch (e) {
        reportError(e);
      }
    }
  };
  const ask = () => {
    if (asked) return;
    asked = true;
    if (performance.now() < awakeUntil) return void frame(run);
    nap = setTimeout(() => {
      nap = null;
      frame(run);
    }, NAP_MS);
  };
  stirring = () => {
    awakeUntil = performance.now() + REST_AFTER_MS;
    if (nap === null) return;
    clearTimeout(nap);
    nap = null;
    frame(run);
  };
  window.requestAnimationFrame = (callback) => {
    waiting.set(++next, callback);
    ask();
    return next;
  };
  window.cancelAnimationFrame = (id) => {
    if (!waiting.delete(id)) cancel(id);
  };
  for (const type of INPUT) window.addEventListener(type, () => stirring(), { capture: true, passive: true });
}
