import * as THREE from 'three';
import { FACES } from '../geometry';
import { type BaguaMove, BaguaState, normalizeSteps } from '../state';
import { type BaguaPieceVisual, setPieceTransform } from './meshes';

interface QueuedTurn {
  readonly move: BaguaMove;
  readonly moving: readonly number[];
  readonly durationMs: number;
}

interface ActiveTurn extends QueuedTurn {
  readonly startMs: number;
  readonly axis: THREE.Vector3;
  readonly angleRad: number;
}

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export class BaguaAnimator {
  private readonly pivot = new THREE.Group();
  private queue: QueuedTurn[] = [];
  private active: ActiveTurn | null = null;
  onApplied: (move: BaguaMove) => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private visuals: readonly BaguaPieceVisual[],
    private state: BaguaState,
  ) {
    root.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): BaguaState {
    return this.state;
  }

  reset(visuals: readonly BaguaPieceVisual[], state: BaguaState): void {
    if (this.active) {
      for (const id of this.active.moving) this.root.add(this.visuals[id].group);
    }
    this.queue = [];
    this.active = null;
    this.visuals = visuals;
    this.state = state;
    this.pivot.quaternion.identity();
    this.syncAll();
  }

  enqueue(move: BaguaMove, moving: readonly number[], durationMs: number): void {
    this.queue.push({ move, moving, durationMs });
  }

  clearQueue(): void {
    this.queue = [];
  }

  syncAll(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setPieceTransform(v, this.state.orientation(v.pieceId));
    }
  }

  update(nowMs: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const steps = normalizeSteps(next.move.steps);
      if (steps === 0) return;

      // Recompute moving pieces from current displayed state for queued turns so rapid inputs stay consistent.
      const check = this.state.checkTurn(next.move.face, steps);
      if (!check.ok) {
        return;
      }

      const share = 0.55 + 0.45 * Math.min(1, Math.abs(steps) / 4);
      const durationMs =
        (next.durationMs * share) / (1 + Math.min(this.queue.length, 6) * 0.35);
      const axis = new THREE.Vector3(...FACES[next.move.face].normal);
      // Clockwise when looking from outside (+normal) = negative angle around +normal.
      const angleRad = -(steps * Math.PI) / 4;

      this.active = {
        ...next,
        moving: check.moving,
        durationMs,
        startMs: nowMs,
        axis,
        angleRad,
      };
      this.pivot.quaternion.identity();
      for (const id of this.active.moving) {
        this.pivot.attach(this.visuals[id].group);
      }
    }

    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (nowMs - a.startMs) / a.durationMs);
    this.pivot.quaternion.setFromAxisAngle(a.axis, a.angleRad * easeInOutCubic(t));

    if (t >= 1) {
      this.state.apply(a.move);
      this.pivot.quaternion.identity();
      for (const id of a.moving) this.root.add(this.visuals[id].group);
      this.active = null;
      this.syncAll();
      this.onApplied(a.move);
    }
  }
}
