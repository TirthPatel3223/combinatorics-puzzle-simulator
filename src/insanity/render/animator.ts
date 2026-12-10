import * as THREE from 'three';
import { AXIS_NORMALS } from '../geometry';
import { type AppliedTurn } from '../notation';
import { type InsanityState } from '../state';
import { type InsanityPieceVisual, setPieceTransform } from './meshes';

interface QueuedTurn {
  readonly turn: AppliedTurn;
  readonly durationMs: number;
}

interface ActiveTurn extends QueuedTurn {
  readonly startMs: number;
  readonly moving: readonly number[];
  readonly axis: THREE.Vector3;
}

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export class InsanityAnimator {
  private readonly pivot = new THREE.Group();
  private queue: QueuedTurn[] = [];
  private active: ActiveTurn | null = null;
  onApplied: (turn: AppliedTurn) => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private visuals: readonly InsanityPieceVisual[],
    private state: InsanityState,
  ) {
    root.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): InsanityState {
    return this.state;
  }

  reset(visuals: readonly InsanityPieceVisual[], state: InsanityState): void {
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

  enqueue(turn: AppliedTurn, durationMs: number): void {
    this.queue.push({ turn, durationMs });
  }

  syncAll(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setPieceTransform(v, this.state.matrix(v.pieceId));
    }
  }

  update(nowMs: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const check = this.state.turnCheck(next.turn.axis, next.turn.angle);
      if (!check.ok) return;

      const share = 0.5 + 0.5 * Math.min(1, Math.abs(next.turn.angle) / Math.PI);
      const durationMs =
        (next.durationMs * share) / (1 + Math.min(this.queue.length, 6) * 0.35);
      const axis = new THREE.Vector3(...AXIS_NORMALS[next.turn.axis]);

      this.active = {
        ...next,
        moving: check.moving,
        durationMs,
        startMs: nowMs,
        axis,
      };
      this.pivot.quaternion.identity();
      for (const id of this.active.moving) this.pivot.attach(this.visuals[id].group);
    }

    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (nowMs - a.startMs) / a.durationMs);
    this.pivot.quaternion.setFromAxisAngle(a.axis, a.turn.angle * easeInOutCubic(t));

    if (t >= 1) {
      this.state.apply(a.turn, false);
      this.pivot.quaternion.identity();
      for (const id of a.moving) this.root.add(this.visuals[id].group);
      this.active = null;
      this.syncAll();
      this.onApplied(a.turn);
    }
  }
}
