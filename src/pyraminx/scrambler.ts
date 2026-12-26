/**
 * Hands out scrambles without making the page wait: a background worker prepares the next one ahead of
 * time. Where there is no worker, or it fails, they are built on the calling thread.
 */

import { readyScramble } from '../render/readyScrambles';
import type { Move } from './geometry';
import { scrambleMoves } from './scramble';

/** The slice of the Worker API used here (so tests can supply a stand-in). */
export interface ScrambleWorkerLike {
  onmessage: ((e: MessageEvent<Move[]>) => void) | null;
  onerror: ((e: unknown) => void) | null;
  postMessage(msg: null): void;
  terminate(): void;
}

export class Scrambler {
  private worker: ScrambleWorkerLike | null = null;
  private ready: Move[] | null = null;
  private waiting: ((moves: Move[]) => void) | null = null;
  private busy = false;

  constructor(makeWorker: () => ScrambleWorkerLike | null) {
    try {
      this.worker = makeWorker();
    } catch {
      this.worker = null;
    }
    if (!this.worker) return;
    this.worker.onmessage = (e) => this.reply(e.data);
    this.worker.onerror = () => this.fail();
    this.prepare();
  }

  /** Calls `cb` with a scramble, at once if one is prepared. Only the latest request is answered. */
  request(cb: (moves: Move[]) => void): void {
    this.ready ??= readyScramble('pyraminx', () => scrambleMoves());
    if (this.ready) {
      const moves = this.ready;
      this.ready = null;
      this.prepare();
      cb(moves);
    } else if (this.worker) {
      this.waiting = cb;
      this.prepare();
    } else {
      cb(scrambleMoves());
    }
  }

  /** Forget a request still waiting for the worker (the user reset or turned meanwhile). */
  cancel(): void {
    this.waiting = null;
  }

  private prepare(): void {
    if (!this.worker || this.busy || this.ready) return;
    this.busy = true;
    this.worker.postMessage(null);
  }

  private reply(moves: Move[]): void {
    this.busy = false;
    const cb = this.waiting;
    this.waiting = null;
    if (cb) {
      cb(moves);
      this.prepare();
    } else {
      this.ready = moves;
    }
  }

  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
    const cb = this.waiting;
    this.waiting = null;
    cb?.(scrambleMoves());
  }
}

/** The real module worker, or null where workers are unavailable. */
export function createScrambleWorker(): ScrambleWorkerLike | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' }) as unknown as ScrambleWorkerLike;
}
