/** Plays turns one after another on its own copy of the state; each ends exactly on the state's motions. */

import * as THREE from 'three';
import { mat3Vec } from '../../puzzle/vec';
import { type State, type Turn, angleOf, move } from '../state';
import { type PieceVisual, place } from './meshes';

interface Queued {
  readonly turn: Turn;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly centre: THREE.Vector3;
  readonly angle: number;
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
    this.visuals.forEach((v, i) => place(this.state.motion(i), v.mesh));
  }

  private begin(next: Queued, start: number): Active {
    const grip = this.state.model.spec.grips[next.turn.grip];
    const angle = angleOf(grip, next.turn.steps);
    const share = 0.55 + 0.45 * Math.min(1, Math.abs(angle) / Math.PI);
    // A long scramble plays every move, so a long queue runs faster.
    const n = this.queue.length;
    const batchScale = n > 40 ? 0.4 : n > 6 ? 0.6 : n > 2 ? 0.75 : 1;
    // Some axes ride along with a piece.
    const frame = grip.frame === undefined ? null : this.state.motion(grip.frame);
    const c = grip.centre ?? ([0, 0, 0] as const);
    const centre = new THREE.Vector3(...(frame ? move(frame, c) : c));
    return {
      turn: next.turn,
      durationMs: Math.max(55, next.durationMs * share * batchScale),
      start,
      axis: new THREE.Vector3(...(frame ? mat3Vec(frame.r, grip.axis) : grip.axis)).normalize(),
      centre,
      angle,
      pieces: (this.state.members(next.turn.grip) ?? []).map((id) => {
        const { mesh } = this.visuals[id];
        return { id, from: mesh.quaternion.clone(), arm: mesh.position.clone().sub(centre) };
      }),
    };
  }

  update(now: number): void {
    let startAt = now;
    for (let iter = 0; iter < 4; iter++) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        this.active = this.begin(next, startAt);
      }
      const a = this.active;
      const t = Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      const k = this.queue.length > 0 ? easeSmooth(t) : easeCubic(t);
      this.spin.setFromAxisAngle(a.axis, a.angle * k);
      for (const p of a.pieces) {
        const { mesh } = this.visuals[p.id];
        mesh.quaternion.multiplyQuaternions(this.spin, p.from);
        mesh.position.copy(p.arm).applyQuaternion(this.spin).add(a.centre);
      }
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
