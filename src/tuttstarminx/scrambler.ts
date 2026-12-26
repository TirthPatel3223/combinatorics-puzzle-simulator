import { readyScramble } from '../render/readyScrambles';
import { type Scramble, generateScramble } from './scramble';

type WorkerLike = Pick<Worker, 'postMessage' | 'terminate'> & {
  onmessage: ((e: MessageEvent<Scramble>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
};

const randomSeed = () => (Math.random() * 2 ** 32) >>> 0;

/**
 * Keeps one scramble ready, made by a worker at start-up and again after each one is handed out, so the
 * page never waits. Without a worker (or if it fails) scrambles are made on the spot.
 */
export class ScrambleSource {
  private worker: WorkerLike | null = null;
  private ready: Scramble | null = null;
  private waiting: ((s: Scramble) => void) | null = null;

  constructor(makeWorker: () => WorkerLike | null) {
    try {
      this.worker = makeWorker();
    } catch {
      this.worker = null;
    }
    if (!this.worker) return;
    this.worker.onmessage = (e) => {
      const next = this.waiting;
      this.waiting = null;
      if (next) {
        next(e.data);
        this.order();
      } else this.ready = e.data;
    };
    this.worker.onerror = () => {
      this.worker?.terminate();
      this.worker = null;
      const next = this.waiting;
      this.waiting = null;
      next?.(generateScramble(randomSeed()));
    };
    this.order();
  }

  /** Calls back with a scramble, at once when one is ready. A second request before that replaces the first. */
  request(done: (s: Scramble) => void): void {
    this.ready ??= readyScramble('tuttstarminx', () => generateScramble(randomSeed()));
    if (this.ready) {
      const s = this.ready;
      this.ready = null;
      this.order();
      done(s);
    } else if (this.worker) this.waiting = done;
    else done(generateScramble(randomSeed()));
  }

  /** Drop a request that has not been answered yet. */
  cancel(): void {
    this.waiting = null;
  }

  private order(): void {
    this.worker?.postMessage({ seed: randomSeed() });
  }
}

export const createScrambleWorker = (): WorkerLike | null =>
  typeof Worker === 'undefined' ? null : (new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike);
