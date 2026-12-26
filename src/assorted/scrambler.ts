/** Prepares scrambles in a worker, one ahead, so that the button starts one at once. */

import type { AssortedId } from './ids';
import type { Model } from './model';
import { type PortableScramble, type Scramble, hydrateScramble, scramblePortable } from './scramble';

export interface ScrambleRequest {
  readonly puzzle: AssortedId;
  readonly seed: number;
}

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

export class Scrambler {
  private worker: Worker | null = null;
  private ready: PortableScramble | null = null;
  private busy = false;
  private waiting: Array<(s: Scramble) => void> = [];

  constructor(private readonly model: Model) {
    try {
      this.worker = new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<PortableScramble>) => this.reply(e.data);
      this.worker.onerror = () => this.fail();
      this.prefetch();
    } catch {
      this.worker = null;
    }
  }

  request(cb: (s: Scramble) => void): void {
    if (this.ready) {
      const p = this.ready;
      this.ready = null;
      this.prefetch();
      cb(hydrateScramble(this.model, p));
    } else if (this.worker) {
      this.waiting.push(cb);
      this.prefetch();
    } else cb(hydrateScramble(this.model, scramblePortable(this.model, randomSeed())));
  }

  private prefetch(): void {
    if (!this.worker || this.busy || this.ready) return;
    this.busy = true;
    this.worker.postMessage({ puzzle: this.model.spec.id, seed: randomSeed() } satisfies ScrambleRequest);
  }

  private reply(p: PortableScramble): void {
    this.busy = false;
    const cb = this.waiting.shift();
    if (cb) {
      this.prefetch();
      cb(hydrateScramble(this.model, p));
    } else this.ready = p;
  }

  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
    for (const cb of this.waiting.splice(0)) this.request(cb);
  }
}
