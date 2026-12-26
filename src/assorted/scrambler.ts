/** Prepares scrambles in a worker, one ahead, so that the button starts one at once. */

import { readyScramble } from '../render/readyScrambles';
import type { AssortedId } from './ids';
import { type Parts, storedModel } from '../render/modelStore';
import type { Model } from './model';
import { type PortableScramble, type Scramble, hydrateScramble, scramblePortable } from './scramble';

export interface ScrambleRequest {
  readonly puzzle: AssortedId;
  readonly seed: number;
  /** What is stored of the puzzle's model, with the first request. */
  readonly stored?: Parts;
}

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

export class Scrambler {
  private worker: Worker | null = null;
  private ready: PortableScramble | null = null;
  private busy = false;
  private sent = false;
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
    this.ready ??= readyScramble('assorted', () => scramblePortable(this.model, randomSeed()));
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
    const { id } = this.model.spec;
    this.worker.postMessage({ puzzle: id, seed: randomSeed(), stored: this.sent ? undefined : storedModel(id) } satisfies ScrambleRequest);
    this.sent = true;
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
