/**
 * Sequential turn animator: turns the pieces of the current turn about its axis on top of their
 * resting orientation, then commits the exact interned state at the end of each turn.
 */

import * as THREE from 'three';
import { axisOf } from '../geometry';
import type { DreidelState, Turn } from '../state';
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

const easeCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeSmooth = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export class DreidelAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called when a turn has finished and its state is committed. */
  onApplied: (t: Turn) => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: DreidelState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state shown on screen (queued turns not committed yet). */
  get visualState(): DreidelState {
    return this.state;
  }

  reset(state: DreidelState): void {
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
    let startAt = now;
    for (let iter = 0; iter < 4; iter++) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        const share = 0.6 + 0.4 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
        // A long scramble plays every move, so a long queue runs faster.
        const n = this.queue.length;
        const batch = n > 30 ? 0.32 : n > 6 ? 0.5 : n > 2 ? 0.75 : 1;
        this.active = {
          turn: next.turn,
          durationMs: Math.max(60, next.durationMs * share * batch),
          start: startAt,
          axis: new THREE.Vector3(...axisOf(next.turn.turn)),
          pieces: this.state.turnCheck(next.turn.turn).moving.map((id) => ({
            id,
            from: this.visuals[id].group.quaternion.clone(),
          })),
        };
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      const k = this.queue.length > 0 ? easeSmooth(t) : easeCubic(t);
      this.spin.setFromAxisAngle(a.axis, a.turn.angle * k);
      for (const p of a.pieces) this.visuals[p.id].group.quaternion.multiplyQuaternions(this.spin, p.from);
      if (t < 1) return;
      const nextStart = a.start + a.durationMs;
      this.state.apply(a.turn);
      this.active = null;
      this.syncAll();
      this.onApplied(a.turn);
      startAt = Math.min(now, Math.max(a.start, nextStart));
      if (this.queue.length === 0) return;
    }
  }
}
