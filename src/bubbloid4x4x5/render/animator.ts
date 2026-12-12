/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. The
 * carried pieces swing about the corner's axis and then snap to their exact placements.
 */

import * as THREE from 'three';
import { CORNERS, type Move, moveAngle } from '../geometry';
import type { BubbloidState } from '../state';
import { type PieceVisual, groupPlacement } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly origin: THREE.Vector3;
  readonly pieces: readonly { readonly id: number; readonly q: THREE.Quaternion; readonly at: THREE.Vector3 }[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class BubbloidAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: BubbloidState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state as currently displayed (queued turns not applied yet). */
  get visualState(): BubbloidState {
    return this.state;
  }

  reset(state: BubbloidState): void {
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
    this.visuals.forEach((v, i) => groupPlacement(i, this.state.pose(i), v.group.quaternion, v.group.position));
  }

  private begin(next: Queued, start: number): Active {
    const corner = CORNERS[next.move.corner];
    return {
      ...next,
      // A long queue (a long algorithm) plays faster.
      durationMs: next.steady ? next.durationMs : next.durationMs / (1 + Math.min(this.queue.length, 8) * 0.25),
      start,
      axis: new THREE.Vector3(...corner.sign).normalize(),
      origin: new THREE.Vector3(...corner.origin),
      pieces: this.state.members(next.move.corner).map((id) => ({
        id,
        q: this.visuals[id].group.quaternion.clone(),
        at: this.visuals[id].group.position.clone(),
      })),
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
      for (const p of a.pieces) {
        const g = this.visuals[p.id].group;
        g.quaternion.multiplyQuaternions(this.spin, p.q);
        g.position.copy(p.at).sub(a.origin).applyQuaternion(this.spin).add(a.origin);
      }
      if (t < 1) return;
      this.state.apply(a.move);
      this.active = null;
      this.syncAll();
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
