/** Plays moves one after another on its own copy of the clock; every step ends exactly on the clock's hours. */

import { type Clock, type Move, type Step, type Train } from '../state';
import type { Pose } from './meshes';

interface Active {
  readonly step: Step;
  readonly last: boolean;
  readonly start: number;
  readonly ms: number;
  readonly train: Train | null;
}

const PUSH_MS = 170;
const FLIP_MS = 520;
/** A turn takes this long, and this much more for every hour. */
const TURN_MS = 130;
const HOUR_MS = 55;
/** However long a scramble is, it plays in about this time. */
const SCRAMBLE_MS = 16000;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class ClockAnimator {
  private queue: { readonly step: Step; readonly last: boolean }[] = [];
  private active: Active | null = null;
  /** How many times faster a long list plays. */
  private rush = 1;
  speed = 1;
  /** Called after each move has been played. */
  onApplied: () => void = () => {};

  constructor(private clock: Clock) {}

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** Steps still to play. */
  get waiting(): number {
    return this.queue.length;
  }

  /** The clock as it is seen: behind the real one while moves play. */
  get seen(): Clock {
    return this.clock;
  }

  reset(clock: Clock): void {
    this.queue = [];
    this.active = null;
    this.clock = clock;
  }

  enqueue(moves: readonly Move[]): void {
    for (const { steps } of moves) {
      // UR0+ with the pins already there: nothing to see, but it counts as played.
      if (!steps.length) this.queue.push({ step: { push: [] }, last: true });
      steps.forEach((step, i) => this.queue.push({ step, last: i === steps.length - 1 }));
    }
    const total = this.queue.reduce((sum, q) => sum + this.length(q.step), 0);
    this.rush = Math.max(1, total / SCRAMBLE_MS);
  }

  private length(step: Step): number {
    if ('push' in step) return step.push.length ? PUSH_MS : 0;
    return 'flip' in step ? FLIP_MS : TURN_MS + HOUR_MS * Math.abs(step.hours);
  }

  /** Moves on to `now`; true if anything changed. */
  update(now: number): boolean {
    if (!this.busy) return false;
    let start = this.active?.start ?? now;
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return true;
        const ms = this.length(next.step) / this.speed / this.rush;
        this.active = { ...next, start, ms, train: 'wheel' in next.step ? this.clock.train(next.step.wheel) : null };
      }
      const { step, last, ms } = this.active;
      if (now < this.active.start + ms) return true;
      start = this.active.start + ms;
      this.clock.apply(step);
      this.active = null;
      if (last) this.onApplied();
    }
  }

  /** What to draw at `now`, and how far the clock is turned over (0 front, 1 back). */
  pose(now: number): Pose & { over: number } {
    const { clock, active } = this;
    const up = clock.up.map(Number);
    const base = { front: clock.front, back: clock.back, pinTurn: clock.pinTurn, up, over: +clock.flipped };
    if (!active) return base;
    const t = ease(Math.min(1, Math.max(0, (now - active.start) / active.ms)));
    const { step, train } = active;
    if ('push' in step) {
      for (const p of step.push) up[p] += clock.up[p] ? -t : t;
      return base;
    }
    if ('flip' in step) return { ...base, over: clock.flipped ? 1 + t : t };
    const h = step.hours * t;
    return {
      ...base,
      front: clock.front.map((v, d) => (train!.front.has(d) ? v + h : v)),
      back: clock.back.map((v, d) => (train!.back.has(d) ? v + h : v)),
      pinTurn: clock.pinTurn.map((v, p) => (train!.pins.has(p) ? v - h : v)),
    };
  }
}
