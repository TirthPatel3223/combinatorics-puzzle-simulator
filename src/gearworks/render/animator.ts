import type * as THREE from 'three';
import type { Machine, Move, State } from '../machine';
import { type GearworkVisuals, stand } from './meshes';

const ease = (t: number): number => t * t * (3 - 2 * t);

/** Plays queued moves one after the other and holds the state that is on screen. */
export class GearworkAnimator {
  private queue: { move: Move; ms: number }[] = [];
  private active: { move: Move; ms: number; start: number } | null = null;
  private shown: State;
  onApplied: () => void = () => {};

  constructor(root: THREE.Group, private readonly machine: Machine, private readonly visuals: GearworkVisuals) {
    this.shown = machine.solved();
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
  get state(): State {
    return this.shown;
  }
  /** `ms` is the time of the usual turn of the puzzle. */
  enqueue(move: Move, ms: number): void {
    this.queue.push({ move, ms: ms * this.machine.effort(move) });
  }
  reset(): void {
    this.queue = [];
    this.active = null;
    this.shown = this.machine.solved();
    this.pose(null, 0);
  }
  /** Shows the puzzle `t` of the way through a move. */
  pose(move: Move | null, t: number): void {
    for (const b of this.visuals.bodies) stand(b.group, this.machine.place(this.shown, b.id, move, t), this.visuals.scale);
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
    this.machine.apply(this.shown, a.move);
    this.active = null;
    this.pose(null, 0);
    this.onApplied();
  }
}
