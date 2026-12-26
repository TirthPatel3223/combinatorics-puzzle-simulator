import { readyScramble } from '../render/readyScrambles';
import { type NamedTurn, readScramble, scramble, seededRng } from './scramble';
import type { CloverOctModel } from './state';

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

type ScrambleWorker = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;

/** Makes scrambles in a worker, one ahead of time, so the page never stalls. Without a worker it makes them on the spot. */
export class CloverOctScrambler {
  private worker: ScrambleWorker | null = null;
  private ready: string | null = null;
  private busy = false;
  private waiting: ((turns: NamedTurn[]) => void) | null = null;

  constructor(
    private readonly model: CloverOctModel,
    makeWorker: () => ScrambleWorker = () => new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' }),
  ) {
    try {
      this.worker = makeWorker();
    } catch {
      return;
    }
    this.worker.onmessage = (e: MessageEvent<string>) => {
      this.busy = false;
      this.ready = e.data;
      this.serve();
    };
    this.worker.onerror = () => {
      this.worker?.terminate();
      this.worker = null;
      this.serve();
    };
    this.prepare();
  }

  /** Calls back with the next scramble; a request still waiting is replaced. */
  request(done: (turns: NamedTurn[]) => void): void {
    this.waiting = done;
    this.ready ??= readyScramble('cloveroctahedron', () => scramble(this.model, seededRng(randomSeed())).text);
    this.serve();
  }

  private prepare(): void {
    if (!this.worker || this.busy || this.ready !== null) return;
    this.busy = true;
    this.worker.postMessage(randomSeed());
  }

  private serve(): void {
    const done = this.waiting;
    if (done && (this.ready !== null || !this.worker)) {
      const text = this.ready ?? scramble(this.model, seededRng(randomSeed())).text;
      this.waiting = null;
      this.ready = null;
      done(readScramble(this.model, text));
    }
    this.prepare();
  }
}
