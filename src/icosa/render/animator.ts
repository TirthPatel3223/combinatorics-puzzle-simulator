/** Plays turns one after another on its own copy of the state; each ends exactly on the state's matrices. */

import * as THREE from 'three';
import { type State, type Turn, flowerTurns } from '../state';
import { type FlowerVisual, type PieceVisual, pieceQuaternion } from './meshes';

interface Queued {
  readonly turn: Turn;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly pieces: readonly { readonly id: number; readonly from: THREE.Quaternion }[];
  readonly rolling: readonly { readonly axis: number; readonly from: number; readonly by: number }[];
}

const easeCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeSmooth = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export class TurnAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: State,
    private readonly flowers: readonly FlowerVisual[] = [],
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): State {
    return this.state;
  }

  reset(state: State): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  enqueue(turn: Turn, durationMs: number): void {
    this.queue.push({ turn, durationMs });
  }

  syncAll(): void {
    this.visuals.forEach((v, i) => pieceQuaternion(this.state.matrix(i), v.mesh.quaternion));
    this.flowers.forEach((f, i) => f.mesh.quaternion.setFromAxisAngle(f.axis, this.state.flowerAngle(i)));
  }

  update(now: number): void {
    let startAt = now;
    for (let iter = 0; iter < 4; iter++) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        const share = 0.55 + 0.45 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
        // A long scramble plays every move, so a long queue runs faster.
        const n = this.queue.length;
        const batchScale = n > 500 ? 0.13 : n > 40 ? 0.26 : n > 6 ? 0.36 : n > 2 ? 0.58 : 1;
        this.active = {
          turn: next.turn,
          durationMs: Math.max(n > 500 ? 13 : n > 150 ? 26 : 55, next.durationMs * share * batchScale),
          start: startAt,
          axis: new THREE.Vector3(...this.state.model.axes[next.turn.axis].a),
          pieces: this.state.members(next.turn.axis, next.turn.layer).map((id) => ({
            id,
            from: this.visuals[id].mesh.quaternion.clone(),
          })),
          rolling: flowerTurns(this.state.model, next.turn).map(({ axis, sectors }) => ({ axis, from: this.state.flowerAngle(axis), by: (sectors * 2 * Math.PI) / this.state.model.flowers!.sides[axis] })),
        };
      }
      const a = this.active;
      const elapsed = now - a.start;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / a.durationMs));
      const k = this.queue.length > 0 ? easeSmooth(t) : easeCubic(t);
      this.spin.setFromAxisAngle(a.axis, a.turn.angle * k);
      for (const p of a.pieces) {
        this.visuals[p.id].mesh.quaternion.multiplyQuaternions(this.spin, p.from);
      }
      for (const r of a.rolling) this.flowers[r.axis].mesh.quaternion.setFromAxisAngle(this.flowers[r.axis].axis, r.from + r.by * k);
      if (t < 1) return;
      const nextStart = a.start + a.durationMs;
      this.state.apply(a.turn, false);
      this.active = null;
      this.syncAll();
      this.onApplied();
      startAt = Math.min(now, Math.max(a.start, nextStart));
      if (this.queue.length === 0) return;
    }
  }
}
