/** Plays turns one after another on its own copy of the state; each ends exactly on the state's poses. */
import * as THREE from 'three';
import type { State, Turn } from '../state';
import { type PieceVisual, settle } from './meshes';

interface Queued {
  readonly turn: Turn;
  readonly durationMs: number;
}
interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly at: THREE.Vector3;
  readonly pieces: readonly { readonly id: number; readonly from: THREE.Quaternion; readonly arm: THREE.Vector3 }[];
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
    this.visuals.forEach((v, i) => settle(v.mesh, this.state.pose(i)));
  }

  update(now: number): void {
    let startAt = now;
    for (let iter = 0; iter < 4; iter++) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        const grip = this.state.model.spec.grips[next.turn.grip];
        const at = new THREE.Vector3(...grip.at);
        // A long scramble plays every move, so a long queue runs faster.
        const n = this.queue.length;
        const batch = n > 40 ? 0.4 : n > 6 ? 0.6 : n > 2 ? 0.75 : 1;
        this.active = {
          turn: next.turn,
          durationMs: Math.max(55, next.durationMs * (0.55 + 0.45 * Math.min(1, Math.abs(next.turn.angle) / Math.PI)) * batch),
          start: startAt,
          axis: new THREE.Vector3(...grip.axis),
          at,
          pieces: this.state.members(next.turn.grip).map((id) => {
            const { mesh } = this.visuals[id];
            return { id, from: mesh.quaternion.clone(), arm: mesh.position.clone().sub(at) };
          }),
        };
      }
      const a = this.active;
      const t = Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      const done = this.queue.length > 0 ? easeSmooth(t) : easeCubic(t);
      this.spin.setFromAxisAngle(a.axis, a.turn.angle * done);
      for (const p of a.pieces) {
        const { mesh } = this.visuals[p.id];
        mesh.quaternion.multiplyQuaternions(this.spin, p.from);
        mesh.position.copy(p.arm).applyQuaternion(this.spin).add(a.at).addScaledVector(a.axis, a.turn.rise * done);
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
