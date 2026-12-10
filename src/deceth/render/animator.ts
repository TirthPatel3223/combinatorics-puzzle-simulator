import * as THREE from 'three';
import { EDGE_AXIS } from '../geometry';
import type { AppliedTurn } from '../notation';
import type { DecethState } from '../state';
import { type DecethVisual, setPieceTransform } from './meshes';

interface Queued {
  readonly turn: AppliedTurn;
  /** Time for a 180° turn; shorter turns are a little quicker. */
  readonly durationMs: number;
  /** Scramble turns keep their pace; hand turns speed up when several are waiting. */
  readonly steady: boolean;
}

interface Active extends Queued {
  readonly start: number;
  readonly pieces: readonly number[];
  readonly axis: THREE.Vector3;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Plays resolved turns one after another on a pivot, then snaps the pieces to the new state. */
export class DecethAnimator {
  private readonly pivot = new THREE.Group();
  private queue: Queued[] = [];
  private active: Active | null = null;
  /** Called after each turn has been applied to the displayed state. */
  onApplied: (t: AppliedTurn) => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private readonly visuals: readonly DecethVisual[],
    private state: DecethState,
  ) {
    root.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** Turns still to be played, the one on screen included. */
  get pending(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  /** The state as currently displayed (queued turns not applied yet). */
  get visualState(): DecethState {
    return this.state;
  }

  reset(state: DecethState): void {
    if (this.active) for (const i of this.active.pieces) this.root.add(this.visuals[i].group);
    this.queue = [];
    this.active = null;
    this.state = state;
    this.pivot.quaternion.identity();
    this.syncAll();
  }

  enqueue(turn: AppliedTurn, durationMs: number, steady = false): void {
    this.queue.push({ turn, durationMs, steady });
  }

  private syncAll(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setPieceTransform(v, this.state.matrix(v.pieceId));
    }
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const pieces = this.state.turnCheck(next.turn.edge, next.turn.layer).moving;
      const share = 0.45 + 0.55 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
      const hurry = next.steady ? 1 : 1 + Math.min(this.queue.length, 6) * 0.35;
      const durationMs = (next.durationMs * share) / hurry;
      this.active = { ...next, durationMs, start: now, pieces, axis: new THREE.Vector3(...EDGE_AXIS[next.turn.edge]) };
      this.pivot.quaternion.identity();
      for (const i of pieces) this.pivot.attach(this.visuals[i].group);
    }
    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
    this.pivot.quaternion.setFromAxisAngle(a.axis, a.turn.angle * ease(t));
    if (t >= 1) {
      this.state.apply(a.turn, false);
      this.pivot.quaternion.identity();
      for (const i of a.pieces) this.root.add(this.visuals[i].group);
      this.active = null;
      this.syncAll();
      this.onApplied(a.turn);
    }
  }
}
