import { readyScramble } from '../render/readyScrambles';
import { storedModel } from '../render/modelStore';
import type { DodecaId } from './ids';
import { type Scramble, scrambleFor } from './scramble';

const seed = () => (Math.random() * 2 ** 32) >>> 0;

/** Works scrambles out in a worker, one ahead, so that a click plays at once and the page never stalls. */
export class Scrambler {
  private worker: Worker | null = null;
  private ready: Scramble | null = null;
  private asked = false;
  /** The worker has the stored model. */
  private sent = false;
  private waiting: ((s: Scramble) => void) | null = null;

  constructor(private readonly id: DodecaId) {
    try {
      this.worker = new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<Scramble>) => this.arrived(e.data);
      this.worker.onerror = () => this.fail();
      this.ask();
    } catch {
      this.worker = null;
    }
  }
  request(done: (s: Scramble) => void): void {
    this.ready ??= readyScramble('dodeca', () => scrambleFor(this.id, seed()));
    if (this.ready) {
      const s = this.ready;
      this.ready = null;
      this.ask();
      done(s);
    } else if (!this.worker) done(scrambleFor(this.id, seed()));
    else {
      this.waiting = done;
      this.ask();
    }
  }
  private ask(): void {
    if (this.asked || !this.worker) return;
    this.asked = true;
    this.worker.postMessage({ id: this.id, seed: seed(), model: this.sent ? undefined : storedModel(this.id) });
    this.sent = true;
  }
  private arrived(s: Scramble): void {
    this.asked = false;
    if (!this.waiting) {
      this.ready = s;
      return;
    }
    const done = this.waiting;
    this.waiting = null;
    this.ask();
    done(s);
  }
  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    const done = this.waiting;
    this.waiting = null;
    done?.(scrambleFor(this.id, seed()));
  }
}
