/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. The
 * carried pieces swing about the face's axis and then snap to their exact placements.
 */

import * as THREE from 'three';
import { FACES, type Move, moveAngle } from '../geometry';
import { PIECE_COUNT } from '../pieces';
import type { Kilominx8State } from '../state';
import { type Kilominx8Visuals, rotationQuaternion } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly pieces: readonly { readonly id: number; readonly q: THREE.Quaternion }[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Kilominx8Animator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  private readonly turned = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: Kilominx8Visuals,
    private state: Kilominx8State,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state as currently displayed (queued turns not applied yet). */
  get visualState(): Kilominx8State {
    return this.state;
  }

  reset(state: Kilominx8State): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  /** Turns still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  enqueue(move: Move, durationMs: number, steady = false): void {
    this.queue.push({ move, durationMs, steady });
  }

  syncAll(): void {
    for (let i = 0; i < PIECE_COUNT; i++) this.visuals.setPose(i, rotationQuaternion(this.state.pose(i), this.turned));
  }

  private begin(next: Queued, start: number): Active {
    return {
      ...next,
      // A long queue (a long algorithm) plays faster.
      durationMs: next.steady ? next.durationMs : next.durationMs / (1 + Math.min(this.queue.length, 8) * 0.25),
      start,
      axis: new THREE.Vector3(...FACES[next.move.face].n),
      pieces: this.state.members(next.move).map((id) => ({ id, q: rotationQuaternion(this.state.pose(id)) })),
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
      for (const p of a.pieces) this.visuals.setPose(p.id, this.turned.multiplyQuaternions(this.spin, p.q));
      if (t < 1) return;
      this.state.apply(a.move);
      this.active = null;
      this.syncAll();
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
