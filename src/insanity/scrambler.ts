import { type AppliedTurn } from './notation';
import { generateScramble } from './scramble';

export interface ScrambleRequest {
  readonly id: number;
  readonly length: number;
  readonly seed: number;
}

export interface ScrambleResult {
  readonly turns: AppliedTurn[];
  /** Leading turns that mix the pieces in cube shape; the rest pull the cube out of shape. */
  readonly mixed: number;
  readonly text: string;
}

export interface ScrambleResponse extends ScrambleResult {
  readonly id: number;
}

/** The slice of the Worker API the prefetcher needs (so tests can supply a stand-in). */
export interface ScrambleWorkerLike {
  onmessage: ((e: MessageEvent<ScrambleResponse>) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onmessageerror: ((e: unknown) => void) | null;
  postMessage(msg: ScrambleRequest): void;
  terminate(): void;
}

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

/**
 * Hands out Insanity Cube scrambles without ever making the page wait for one.
 *
 * Building a scramble is heavy (it asks the engine for the stop tables of every free axis at every
 * step), so a background worker prepares the next one ahead of time, at start-up and again right after
 * each one is handed out. `request()` then normally answers at once from the prepared scramble. If the
 * worker is unavailable or fails, scrambles are built on the calling thread instead.
 */
export class ScramblePrefetcher {
  private worker: ScrambleWorkerLike | null;
  private nextId = 1;
  /** Id of the request the worker is busy with, or 0 when it is idle. */
  private inFlight = 0;
  private ready: ScrambleResult | null = null;
  private waiting: Array<(r: ScrambleResult) => void> = [];
  private disposed = false;

  constructor(
    private readonly length: number,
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

  /** Whether a scramble is prepared right now (a request would be answered immediately). */
  get isReady(): boolean {
    return this.ready !== null;
  }

  /**
   * Calls `cb` with a scramble: at once if one is prepared (the normal case), otherwise as soon as the
   * worker finishes, or straight away from a synchronous build when there is no worker.
   */
  request(cb: (r: ScrambleResult) => void): void {
    if (this.ready) {
      const r = this.ready;
      this.ready = null;
      this.prefetch();
      cb(r);
      return;
    }
    if (!this.worker) {
      const { turns, mixed, text } = generateScramble(this.length, randomSeed());
      cb({ turns, mixed, text });
      return;
    }
    this.waiting.push(cb);
    this.prefetch();
  }

  dispose(): void {
    this.disposed = true;
    this.waiting = [];
    this.worker?.terminate();
    this.worker = null;
  }

  private prefetch(): void {
    if (!this.worker || this.inFlight || this.ready || this.disposed) return;
    this.inFlight = this.nextId++;
    this.worker.postMessage({ id: this.inFlight, length: this.length, seed: randomSeed() });
  }

  private onReply(r: ScrambleResponse): void {
    if (r.id !== this.inFlight) return;
    this.inFlight = 0;
    const result: ScrambleResult = { turns: r.turns, mixed: r.mixed, text: r.text };
    const cb = this.waiting.shift();
    if (cb) {
      cb(result);
      this.prefetch();
    } else {
      this.ready = result;
    }
  }

  /** The worker died: fall back to building scrambles here and answer anyone still waiting. */
  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    this.inFlight = 0;
    const waiting = this.waiting;
    this.waiting = [];
    for (const cb of waiting) {
      const { turns, mixed, text } = generateScramble(this.length, randomSeed());
      cb({ turns, mixed, text });
    }
  }
}

/** Start the real module worker; `null` where workers are unavailable (the caller falls back). */
export function createScrambleWorker(): ScrambleWorkerLike | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./scrambleWorker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as ScrambleWorkerLike;
}
