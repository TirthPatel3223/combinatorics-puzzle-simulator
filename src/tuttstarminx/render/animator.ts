import * as THREE from 'three';
import { HEXAGONS } from '../geometry';
import type { AppliedTurn } from '../notation';
import type { StarminxState } from '../state';
import { type StarminxVisual, place } from './meshes';

interface Queued {
  readonly turn: AppliedTurn;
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

/**
 * Plays resolved turns one after another on its own copy of the state, which lags behind the app's. The
 * moving pieces swing about the hexagon's axis and then snap to their exact places.
 */
export class StarminxAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly StarminxVisual[],
    private state: StarminxState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state as displayed (queued turns not applied yet). */
  get visualState(): StarminxState {
    return this.state;
  }

  reset(state: StarminxState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  enqueue(turn: AppliedTurn, durationMs: number, steady = false): void {
    this.queue.push({ turn, durationMs, steady });
  }

  syncAll(): void {
    for (const v of this.visuals) place(v, this.state.matrix(v.pieceId));
  }

  private begin(next: Queued, start: number): Active {
    // Short turns take less time; a long queue of typed moves plays faster.
    const share = 0.5 + 0.5 * Math.min(1, (Math.abs(next.turn.angle) * 1.5) / Math.PI);
    const rush = next.steady ? 1 : 1 + Math.min(this.queue.length, 6) * 0.35;
    return {
      ...next,
      durationMs: (next.durationMs * share) / rush,
      start,
      axis: new THREE.Vector3(...HEXAGONS[next.turn.part]),
      pieces: this.state.turnCheck(next.turn.part).moving.map((id) => ({ id, q: this.visuals[id].group.quaternion.clone() })),
    };
  }

  update(now: number): void {
    // When turns are shorter than a frame, several finish in one update.
    let start = now;
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        this.active = this.begin(next, start);
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      this.spin.setFromAxisAngle(a.axis, a.turn.angle * ease(t));
      for (const p of a.pieces) this.visuals[p.id].group.quaternion.multiplyQuaternions(this.spin, p.q);
      if (t < 1) return;
      for (const id of this.state.apply(a.turn)) place(this.visuals[id], this.state.matrix(id));
      this.active = null;
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
