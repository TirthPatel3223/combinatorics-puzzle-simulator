/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. The
 * carried pieces swing about the face's axis. On this core a piece's old and new places are not
 * exactly 36° apart, so the small difference is worked in evenly over the turn.
 */

import * as THREE from 'three';
import type { Vec3 } from '../../puzzle/vec';
import { type Move, type Pose, type SunState, moveAngle } from '../state';
import { type PieceVisual, orient, quaternionOf } from './meshes';

interface Queued {
  readonly move: Move;
  readonly moving: readonly number[];
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}

interface Path {
  readonly from: THREE.Quaternion;
  /** Where it must be at the start of a perfect swing to end in its new place. */
  readonly settled: THREE.Quaternion;
  readonly fromAt: THREE.Vector3;
  readonly settledAt: THREE.Vector3;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly paths: readonly Path[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class SunAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: SunState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** Turns still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  reset(state: SunState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  /** `moving` must be what the turn carries at that point of the queue. */
  enqueue(move: Move, moving: readonly number[], durationMs: number, steady = false): void {
    this.queue.push({ move, moving, durationMs, steady });
  }

  private syncAll(): void {
    this.visuals.forEach((v, i) => orient(v.group, this.state.pose(i)));
  }

  private begin(next: Queued, start: number): Active {
    const axis = new THREE.Vector3(...(this.state.model.geometry.faces[next.move.face].normal as [number, number, number]));
    const back = new THREE.Quaternion().setFromAxisAngle(axis, -moveAngle(next.move));
    const vec = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
    const paths = next.moving.map((id): Path => {
      const now = this.state.pose(id);
      const then: Pose = this.state.model.pose(this.state.model.turned(this.state.place(id), next.move.face, next.move.k));
      return {
        from: quaternionOf(now.m),
        fromAt: vec(now.t),
        settled: back.clone().multiply(quaternionOf(then.m)),
        settledAt: vec(then.t).applyQuaternion(back),
      };
    });
    return {
      ...next,
      // A long queue (a long algorithm) plays faster.
      durationMs: next.steady ? next.durationMs : next.durationMs / (1 + Math.min(this.queue.length, 8) * 0.25),
      start,
      axis,
      paths,
    };
  }

  update(now: number): void {
    // When turns are shorter than a frame, several finish in one update: each starts where the one
    // before ended, so a scramble takes the same time on a slow screen as on a fast one.
    let start = now;
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        this.active = this.begin(next, start);
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      const s = ease(t);
      this.spin.setFromAxisAngle(a.axis, moveAngle(a.move) * s);
      a.moving.forEach((id, i) => {
        const g = this.visuals[id].group;
        const p = a.paths[i];
        g.quaternion.slerpQuaternions(p.from, p.settled, s).premultiply(this.spin);
        g.position.lerpVectors(p.fromAt, p.settledAt, s).applyQuaternion(this.spin);
      });
      if (t < 1) return;
      this.state.carry(a.move, a.moving);
      this.active = null;
      for (const id of a.moving) orient(this.visuals[id].group, this.state.pose(id));
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
