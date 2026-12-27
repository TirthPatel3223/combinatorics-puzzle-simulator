/** Plays turns one after another on its own copy of the state; each ends exactly on the state's matrices. */

import * as THREE from 'three';
import type { State, Turn } from '../state';
import { type PieceVisual, pieceQuaternion } from './meshes';

interface Queued {
  readonly turn: Turn;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly angle: number;
  readonly pieces: readonly Moving[];
  /** The layer that hidden gears move along. */
  readonly along: { readonly axis: THREE.Vector3; readonly angle: number; readonly pieces: readonly Moving[] } | null;
}

interface Moving {
  readonly id: number;
  readonly from: THREE.Quaternion;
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

  private syncAll(): void {
    this.visuals.forEach((v, i) => pieceQuaternion(this.state.matrix(i), v.mesh.quaternion));
  }

  update(now: number): void {
    let startAt = now;
    for (let iter = 0; iter < 4; iter++) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        const grip = this.state.model.spec.grips[next.turn.grip];
        const { angle } = next.turn;
        const moving = (layer: number): Moving[] => this.state.members(layer).map((id) => ({ id, from: this.visuals[id].mesh.quaternion.clone() }));
        const more = this.state.along(next.turn);
        const share = 0.55 + 0.45 * Math.min(1, Math.abs(angle) / Math.PI);
        // A long scramble plays every move, so a long queue runs faster.
        const n = this.queue.length;
        const batchScale = n > 40 ? 0.4 : n > 6 ? 0.6 : n > 2 ? 0.75 : 1;
        this.active = {
          turn: next.turn,
          durationMs: Math.max(55, next.durationMs * share * batchScale),
          start: startAt,
          axis: new THREE.Vector3(...grip.axis),
          angle,
          pieces: moving(next.turn.grip),
          along: more && { axis: new THREE.Vector3(...more.axis), angle: more.angle, pieces: moving(more.layer) },
        };
      }
      const a = this.active;
      const t = Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      const k = this.queue.length > 0 ? easeSmooth(t) : easeCubic(t);
      for (const part of a.along ? [a, a.along] : [a]) {
        this.spin.setFromAxisAngle(part.axis, part.angle * k);
        for (const p of part.pieces) this.visuals[p.id].mesh.quaternion.multiplyQuaternions(this.spin, p.from);
      }
      if (t < 1) return;
      const nextStart = a.start + a.durationMs;
      this.state.apply(a.turn);
      this.active = null;
      this.syncAll();
      this.onApplied();
      startAt = Math.min(now, Math.max(a.start, nextStart));
      if (this.queue.length === 0) return;
    }
  }
}
