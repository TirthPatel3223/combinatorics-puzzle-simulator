/**
 * Hands out scrambles without making the page wait. Each one is a random position solved backwards,
 * which needs lookup tables and a search, so a background worker keeps the next one ready.
 */

import { readyScramble } from '../render/readyScrambles';
import { type Scramble, generateScramble } from './scramble';

export interface ScrambleWorkerLike {
  onmessage: ((e: MessageEvent<Scramble>) => void) | null;
  onerror: ((e: unknown) => void) | null;
  postMessage(msg: null): void;
  terminate(): void;
}

export class Scrambler {
  private worker: ScrambleWorkerLike | null = null;
  private ready: Scramble | null = null;
  private waiting: ((s: Scramble) => void) | null = null;
  private busy = false;

  constructor(makeWorker: () => ScrambleWorkerLike | null = createScrambleWorker) {
    try {
      this.worker = makeWorker();
    } catch {
      this.worker = null;
    }
    if (!this.worker) return;
    this.worker.onmessage = (e) => {
      this.busy = false;
      const waiting = this.waiting;
      this.waiting = null;
      if (waiting) {
        waiting(e.data);
        this.prefetch();
      } else {
        this.ready = e.data;
      }
    };
    // Without a worker, build on this thread: slower, but the button still works.
    this.worker.onerror = () => {
      this.worker?.terminate();
      this.worker = null;
      this.busy = false;
      const waiting = this.waiting;
      this.waiting = null;
      waiting?.(generateScramble());
    };
    this.prefetch();
  }

  /** Calls `use` with a fresh scramble, at once if one is ready. A later request replaces an earlier one. */
  request(use: (s: Scramble) => void): void {
    this.ready ??= readyScramble('square1', () => generateScramble());
    if (this.ready) {
      const s = this.ready;
      this.ready = null;
      this.prefetch();
      use(s);
    } else if (this.worker) {
      this.waiting = use;
      this.prefetch();
    } else {
      use(generateScramble());
    }
  }

  private prefetch(): void {
    if (!this.worker || this.busy || this.ready) return;
    this.busy = true;
    this.worker.postMessage(null);
  }
}

function createScrambleWorker(): ScrambleWorkerLike | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./scrambleWorker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as ScrambleWorkerLike;
}
