import { readyScramble } from '../render/readyScrambles';
import {
  type PortableScramble,
  type Scramble,
  hydrateScramble,
  scramblePortable,
} from './scramble';
import type { MasterCloverModel } from './state';

export interface ScrambleRequest {
  readonly id: number;
  readonly seed: number;
}

export interface ScrambleResponse {
  readonly id: number;
  readonly result: PortableScramble;
}

export interface ScrambleWorkerLike {
  onmessage: ((e: MessageEvent<ScrambleResponse>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onmessageerror: ((e: MessageEvent) => void) | null;
  postMessage(msg: ScrambleRequest): void;
  terminate(): void;
}

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

/**
 * Prepares LanLan Master Clover Cube algorithm scrambles off the main thread so clicking Scramble
 * begins animation instantaneously and pre-warms the next scramble.
 */
export class MasterCloverScrambler {
  private worker: ScrambleWorkerLike | null;
  private nextId = 1;
  private inFlight = 0;
  private ready: PortableScramble | null = null;
  private waiting: Array<(s: Scramble) => void> = [];
  private disposed = false;

  constructor(
    private readonly model: MasterCloverModel,
    makeWorker: () => ScrambleWorkerLike | null,
  ) {
    let w: ScrambleWorkerLike | null = null;
    try {
      w = makeWorker();
    } catch {
      w = null;
    }
    this.worker = w;
    if (w) {
      w.onmessage = (e) => this.onReply(e.data);
      w.onerror = () => this.fail();
      w.onmessageerror = () => this.fail();
      this.prefetch();
    }
  }

  get isReady(): boolean {
    return this.ready !== null;
  }

  request(cb: (s: Scramble) => void): void {
    this.ready ??= readyScramble('masterclover', () => scramblePortable(randomSeed()));
    if (this.ready) {
      const p = this.ready;
      this.ready = null;
      this.prefetch();
      cb(hydrateScramble(this.model, p));
      return;
    }
    if (!this.worker) {
      cb(hydrateScramble(this.model, scramblePortable(randomSeed())));
      return;
    }
    this.waiting.push(cb);
    this.prefetch();
  }

  dispose(): void {
    this.disposed = true;
    this.worker?.terminate();
    this.worker = null;
  }

  private prefetch(): void {
    if (this.disposed || !this.worker || this.ready || this.inFlight !== 0) return;
    this.inFlight = this.nextId++;
    this.worker.postMessage({ id: this.inFlight, seed: randomSeed() });
  }

  private onReply(res: ScrambleResponse): void {
    if (this.disposed || res.id !== this.inFlight) return;
    this.inFlight = 0;
    const cb = this.waiting.shift();
    if (cb) {
      this.prefetch();
      cb(hydrateScramble(this.model, res.result));
      return;
    }
    this.ready = res.result;
  }

  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    this.inFlight = 0;
    const pending = this.waiting.splice(0);
    for (const cb of pending) {
      cb(hydrateScramble(this.model, scramblePortable(randomSeed())));
    }
  }
}

export function createScrambleWorker(): ScrambleWorkerLike | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' });
}
