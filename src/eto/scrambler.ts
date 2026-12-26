import { readyScramble } from '../render/readyScrambles';
import { etoModel } from './pieces';
import { generateScramble } from './scramble';
import type { EtoTurn } from './state';

export interface ScrambleRequest {
  readonly id: number;
  readonly seed: number;
}
export interface ScrambleResponse {
  readonly id: number;
  readonly turns: readonly EtoTurn[];
}
/** The slice of the Worker API used here, so that tests can supply a stand-in. */
export interface ScrambleWorkerLike {
  onmessage: ((e: MessageEvent<ScrambleResponse>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onmessageerror: ((e: MessageEvent) => void) | null;
  postMessage(msg: ScrambleRequest): void;
  terminate(): void;
}

const randomSeed = (): number => (Math.random() * 2 ** 32) >>> 0;

/**
 * Hands out scrambles. Building one takes up to a few seconds, so a worker prepares the next one ahead of time;
 * where it cannot run, scrambles are built on the spot.
 */
export class EtoScrambler {
  private worker: ScrambleWorkerLike | null = null;
  private inFlight = 0;
  private lastId = 0;
  private ready: readonly EtoTurn[] | null = null;
  private waiting: ((turns: readonly EtoTurn[]) => void) | null = null;

  /** `build` makes a scramble on the spot. */
  constructor(
    makeWorker: () => ScrambleWorkerLike | null,
    private readonly build: () => readonly EtoTurn[] = () => generateScramble(etoModel(), randomSeed()).turns,
  ) {
    try {
      this.worker = makeWorker();
    } catch {
      this.worker = null;
    }
    if (!this.worker) return;
    this.worker.onmessage = (e) => this.onReply(e.data);
    this.worker.onerror = () => this.fail();
    this.worker.onmessageerror = () => this.fail();
    this.prefetch();
  }

  /** Calls `cb` with a scramble, at once if one is prepared. A newer request takes the place of a waiting one. */
  request(cb: (turns: readonly EtoTurn[]) => void): void {
    this.ready ??= readyScramble('eto', () => this.build());
    if (this.ready) {
      const turns = this.ready;
      this.ready = null;
      this.prefetch();
      cb(turns);
    } else if (this.worker) {
      this.waiting = cb;
      this.prefetch();
    } else cb(this.build());
  }

  cancel(): void {
    this.waiting = null;
  }

  private prefetch(): void {
    if (!this.worker || this.inFlight || this.ready) return;
    this.inFlight = ++this.lastId;
    this.worker.postMessage({ id: this.inFlight, seed: randomSeed() });
  }

  private onReply(r: ScrambleResponse): void {
    if (r.id !== this.inFlight) return;
    this.inFlight = 0;
    const cb = this.waiting;
    this.waiting = null;
    if (!cb) this.ready = r.turns;
    else {
      this.prefetch();
      cb(r.turns);
    }
  }

  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    const cb = this.waiting;
    this.waiting = null;
    cb?.(this.build());
  }
}

export function createScrambleWorker(): ScrambleWorkerLike | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' }) as unknown as ScrambleWorkerLike;
}
