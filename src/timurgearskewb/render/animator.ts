import type * as THREE from 'three';
import { bodyMatrix } from '../bodies';
import { type Move, SPIN } from '../notation';
import { TimurGearSkewbState } from '../state';
import { type SkewbVisuals, place } from './meshes';

/** Gears start and stop gently, but run evenly in between, so that their teeth can be followed. */
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Plays queued moves one after the other and holds the state that is on screen. */
export class TimurGearSkewbAnimator {
  private queue: { move: Move; ms: number }[] = [];
  private active: { move: Move; ms: number; start: number } | null = null;
  private shown = TimurGearSkewbState.solved();
  onApplied: () => void = () => {};

  constructor(root: THREE.Group, private readonly visuals: SkewbVisuals) {
    for (const v of visuals.bodies) root.add(v.group);
    root.add(visuals.core);
    this.pose(null, 0);
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }
  get pending(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }
  get state(): TimurGearSkewbState {
    return this.shown;
  }
  /** `ms` is the time of a third of a turn; running the gears by one tooth takes half of that. */
  enqueue(move: Move, ms: number): void {
    this.queue.push({ move, ms: move.corner === SPIN ? ms * 0.5 : ms });
  }
  reset(): void {
    this.queue = [];
    this.active = null;
    this.shown = TimurGearSkewbState.solved();
    this.pose(null, 0);
  }
  /** Shows the puzzle `t` of the way through a move. */
  pose(move: Move | null, t: number): void {
    for (const b of this.visuals.bodies) place(b.group, bodyMatrix(this.shown, b, move, t));
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      this.active = { move: next.move, ms: next.ms / (1 + Math.min(this.queue.length, 4) * 0.12), start: now };
    }
    const a = this.active;
    const t = Math.max(0, Math.min(1, (now - a.start) / Math.max(1, a.ms)));
    if (t < 1) {
      this.pose(a.move, ease(t));
      return;
    }
    this.shown.apply(a.move);
    this.active = null;
    this.pose(null, 0);
    this.onApplied();
  }
}
