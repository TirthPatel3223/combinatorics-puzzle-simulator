/** Scrambles off the main thread, with the next one made ahead so that Scramble starts at once. */

import { readyScramble } from '../render/readyScrambles';
import { type ScrambleStep, scramble } from './scramble';
import type { ScrambleReply } from './scrambleWorker';

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

export class Scrambler {
  private worker: Worker | null = null;
  private ready: ScrambleStep[] | null = null;
  private waiting: ((steps: ScrambleStep[]) => void) | null = null;
  private pending = false;

  constructor() {
    if (typeof Worker === 'undefined') return;
    this.worker = new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<ScrambleReply>) => {
      this.pending = false;
      const cb = this.waiting;
      this.waiting = null;
      if (cb) {
        this.prefetch();
        cb(e.data.steps);
      } else {
        this.ready = e.data.steps;
      }
    };
    this.worker.onerror = () => {
      this.worker?.terminate();
      this.worker = null;
      const cb = this.waiting;
      this.waiting = null;
      cb?.(scramble(randomSeed()));
    };
    this.prefetch();
  }

  /** Call `cb` with a new scramble; a later request before it arrives replaces the callback. */
  request(cb: (steps: ScrambleStep[]) => void): void {
    this.ready ??= readyScramble('sunminx', () => scramble(randomSeed()));
    if (this.ready) {
      const steps = this.ready;
      this.ready = null;
      this.prefetch();
      cb(steps);
    } else if (this.worker) {
      this.waiting = cb;
      this.prefetch();
    } else {
      cb(scramble(randomSeed()));
    }
  }

  /** Forget a request that has not been answered. */
  cancel(): void {
    this.waiting = null;
  }

  private prefetch(): void {
    if (!this.worker || this.pending || this.ready) return;
    this.pending = true;
    this.worker.postMessage({ id: 0, seed: randomSeed() });
  }
}
