/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. The
 * carried pieces swing about the face's axis and then snap to their exact orientations.
 */

import * as THREE from 'three';
import { FACES } from '../geometry';
import { type Move, type SunminxState, moveAngle } from '../state';
import { type PieceVisual, orient } from './meshes';

interface Queued {
  readonly move: Move;
  readonly moving: readonly number[];
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly from: readonly THREE.Quaternion[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class SunminxAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: SunminxState,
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

  reset(state: SunminxState): void {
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
    this.visuals.forEach((v, i) => orient(v.group, this.state.orientation(i)));
  }

  private begin(next: Queued, start: number): Active {
    return {
      ...next,
      // A long queue (a long algorithm) plays faster.
      durationMs: next.steady ? next.durationMs : next.durationMs / (1 + Math.min(this.queue.length, 8) * 0.25),
      start,
      axis: new THREE.Vector3(...FACES[next.move.face].n),
      from: next.moving.map((id) => this.visuals[id].group.quaternion.clone()),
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
      this.spin.setFromAxisAngle(a.axis, moveAngle(a.move) * ease(t));
      a.moving.forEach((id, i) => this.visuals[id].group.quaternion.multiplyQuaternions(this.spin, a.from[i]));
      if (t < 1) return;
      this.state.carry(a.move, a.moving);
      this.active = null;
      for (const id of a.moving) orient(this.visuals[id].group, this.state.orientation(id));
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
