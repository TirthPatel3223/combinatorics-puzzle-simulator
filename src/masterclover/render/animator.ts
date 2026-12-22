/**
 * Sequential turn animator for the LanLan Master Clover Cube.
 *
 * Rotates the pieces inside the turned cut about its edge axis on a shadow copy of the state, then
 * snaps every piece to its exact interned `OrientationTable` matrix on completion.
 */

import * as THREE from 'three';
import { AXES, cutAxis } from '../geometry';
import type { MasterCloverState, Turn } from '../state';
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

export class MasterCloverAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: MasterCloverState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): MasterCloverState {
    return this.state;
  }

  reset(state: MasterCloverState): void {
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
        const share = 0.55 + 0.45 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
        // A long scramble plays every move, so a long queue runs faster.
        const n = this.queue.length;
        const batchScale = n > 40 ? 0.26 : n > 6 ? 0.36 : n > 2 ? 0.58 : 1;
        this.active = {
          turn: next.turn,
          durationMs: Math.max(55, next.durationMs * share * batchScale),
          start: startAt,
          axis: new THREE.Vector3(...AXES[cutAxis(next.turn.cut)]),
          pieces: this.state.members(next.turn.cut).map((id) => ({
            id,
            from: this.visuals[id].group.quaternion.clone(),
          })),
        };
      }
      const a = this.active;
      const elapsed = now - a.start;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / a.durationMs));
      const k = this.queue.length > 0 ? easeSmooth(t) : easeCubic(t);
      this.spin.setFromAxisAngle(a.axis, a.turn.angle * k);
      for (const p of a.pieces) {
        this.visuals[p.id].group.quaternion.multiplyQuaternions(this.spin, p.from);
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
