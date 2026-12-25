/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. The
 * carried pieces swing about the face's axis. On this core a piece's old and new places are not
 * exactly 36° apart, so it goes through its places at every 36° stop of the turn, and the small
 * difference between two of them is worked in evenly on the way.
 */

import * as THREE from 'three';
import { type Move, type SunState, moveAngle } from '../state';
import { type PieceVisual, orient, quaternionOf } from './meshes';

interface Queued {
  readonly move: Move;
  readonly moving: readonly number[];
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}

/**
 * Per piece, for every 36° stop from the start (0) to the end of the turn: where the piece must be
 * before a perfect swing to that stop, to arrive in its place there.
 */
interface Path {
  readonly turn: readonly THREE.Quaternion[];
  readonly at: readonly THREE.Vector3[];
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
    const { model } = this.state;
    const stops = Array.from({ length: Math.abs(next.move.k) + 1 }, (_, i) => ({ face: next.move.face, k: i * Math.sign(next.move.k) }));
    const back = stops.map((m) => new THREE.Quaternion().setFromAxisAngle(axis, -moveAngle(m)));
    const paths = next.moving.map((id): Path => {
      const poses = stops.map((m) => model.pose(model.turned(this.state.place(id), m.face, m.k)));
      return {
        turn: poses.map((p, i) => back[i].clone().multiply(quaternionOf(p.m))),
        at: poses.map((p, i) => new THREE.Vector3(p.t[0], p.t[1], p.t[2]).applyQuaternion(back[i])),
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
      const tenths = Math.abs(a.move.k);
      const i0 = Math.min(tenths - 1, Math.floor(s * tenths));
      const part = s * tenths - i0;
      a.moving.forEach((id, i) => {
        const g = this.visuals[id].group;
        const p = a.paths[i];
        g.quaternion.slerpQuaternions(p.turn[i0], p.turn[i0 + 1], part).premultiply(this.spin);
        g.position.lerpVectors(p.at[i0], p.at[i0 + 1], part).applyQuaternion(this.spin);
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
