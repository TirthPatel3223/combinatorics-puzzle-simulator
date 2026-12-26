import * as THREE from 'three';
import type { TetraModel } from '../pieces';
import { mat3Mul } from '../../puzzle/vec';
import { TetraState, type TetraTurn, pieceMotion } from '../state';
import { type TetraVisual, placeVisual } from './meshes';

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Plays queued turns one after the other and holds the state that is on screen. */
export class TetraAnimator {
  private readonly pivot = new THREE.Group();
  private queue: { turn: TetraTurn; ms: number }[] = [];
  private active: { turn: TetraTurn; ms: number; start: number; moving: readonly number[]; axis: THREE.Vector3 } | null = null;
  private shown: TetraState;
  onApplied: () => void = () => {};

  constructor(private readonly root: THREE.Group, private readonly visuals: readonly TetraVisual[], private readonly model: TetraModel) {
    this.shown = TetraState.solved(model);
    root.add(this.pivot);
    this.place();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get pending(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  get state(): TetraState {
    return this.shown;
  }

  enqueue(turn: TetraTurn, ms: number): void {
    this.queue.push({ turn, ms });
  }

  reset(): void {
    this.queue = [];
    this.active = null;
    this.shown = TetraState.solved(this.model);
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
      for (const i of moving) if (!this.model.pieces[i].gear) this.pivot.add(this.visuals[i].group);
    }
    const a = this.active;
    const t = Math.min(1, (now - a.start) / Math.max(1, a.ms));
    const angle = a.turn.angle * ease(Math.max(0, t));
    this.pivot.quaternion.setFromAxisAngle(a.axis, -angle);
    for (const i of a.moving) {
      if (!this.model.pieces[i].gear) continue;
      const m = this.shown.matrix(i);
      placeVisual(this.visuals[i], mat3Mul(pieceMotion(this.model.pieces[i], m, this.model.grips[a.turn.grip], angle), m));
    }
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
