/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. Turns
 * arrive already checked. The moving pieces are rotated about the axis and then snap to their exact
 * orientations.
 */

import * as THREE from 'three';
import { AXES } from '../geometry';
import type { AndromedaState, Turn } from '../state';
import { type PieceVisual, pieceQuaternion } from './meshes';

interface Queued {
  readonly turn: Turn;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly pieces: readonly { readonly id: number; readonly from: THREE.Quaternion }[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class AndromedaAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: AndromedaState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state as currently displayed (queued turns not applied yet). */
  get visualState(): AndromedaState {
    return this.state;
  }

  reset(state: AndromedaState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  enqueue(turn: Turn, durationMs: number): void {
    this.queue.push({ turn, durationMs });
  }

  syncAll(): void {
    this.visuals.forEach((v, i) => pieceQuaternion(this.state.matrix(i), v.group.quaternion));
  }

  update(now: number): void {
    // The turns that mix a scramble are shorter than a frame, so several may end in one.
    let startAt = now;
    for (let i = 0; i < 4; i++) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        // Short turns take less time; a long queue (a scramble) plays faster.
        const share = 0.5 + 0.5 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
        this.active = {
          turn: next.turn,
          durationMs: (next.durationMs * share) / (1 + Math.min(this.queue.length, 8) * 0.35),
          start: startAt,
          axis: new THREE.Vector3(...AXES[next.turn.axis]),
          pieces: this.state.members(next.turn.axis).map((id) => ({ id, from: this.visuals[id].group.quaternion.clone() })),
        };
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
      this.spin.setFromAxisAngle(a.axis, a.turn.angle * ease(t));
      for (const p of a.pieces) this.visuals[p.id].group.quaternion.multiplyQuaternions(this.spin, p.from);
      if (t < 1) return;
      this.state.apply(a.turn, false);
      this.active = null;
      this.syncAll();
      this.onApplied();
      startAt = Math.min(now, a.start + a.durationMs);
    }
  }
}
