import * as THREE from 'three';
import type { OctaModel } from '../pieces';
import { OctaState, type OctaTurn } from '../state';
import { type OctaVisual, placeVisual } from './meshes';

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Plays queued turns one after the other and holds the state that is on screen. */
export class OctaAnimator {
  private readonly pivot = new THREE.Group();
  private queue: { turn: OctaTurn; ms: number }[] = [];
  private active: { turn: OctaTurn; ms: number; start: number; moving: readonly number[]; axis: THREE.Vector3 } | null = null;
  private shown: OctaState;
  onApplied: () => void = () => {};

  constructor(private readonly root: THREE.Group, private readonly visuals: readonly OctaVisual[], private readonly model: OctaModel) {
    this.shown = OctaState.solved(model);
    root.add(this.pivot);
    this.place();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get pending(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  get state(): OctaState {
    return this.shown;
  }

  enqueue(turn: OctaTurn, ms: number): void {
    this.queue.push({ turn, ms });
  }

  reset(): void {
    this.queue = [];
    this.active = null;
    this.shown = OctaState.solved(this.model);
    this.pivot.quaternion.identity();
    this.place();
  }

  private place(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      placeVisual(v, this.shown.matrix(v.id));
    }
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const { moving } = this.shown.check(next.turn.grip);
      const share = 0.55 + 0.45 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
      const ms = (next.ms * share) / (1 + Math.min(this.queue.length, 4) * 0.12);
      this.active = { turn: next.turn, ms, start: now, moving, axis: new THREE.Vector3(...this.model.grips[next.turn.grip].normal) };
      this.pivot.quaternion.identity();
      for (const i of moving) this.pivot.add(this.visuals[i].group);
    }
    const a = this.active;
    const t = Math.min(1, (now - a.start) / Math.max(1, a.ms));
    this.pivot.quaternion.setFromAxisAngle(a.axis, -a.turn.angle * ease(Math.max(0, t)));
    if (t < 1) return;
    this.shown.apply(a.turn);
    this.active = null;
    this.pivot.quaternion.identity();
    for (const i of a.moving) {
      this.root.add(this.visuals[i].group);
      placeVisual(this.visuals[i], this.shown.matrix(i));
    }
    this.onApplied();
  }
}
