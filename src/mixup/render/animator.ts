import * as THREE from 'three';
import { type SliceSpec } from '../geometry';
import { type MixupMove } from '../notation';
import { MixupState } from '../state';
import { type MixupPieceVisual, setPieceTransform } from './meshes';

interface QueuedTurn {
  readonly move: MixupMove;
  readonly durationMs: number;
}

interface ActiveTurn extends QueuedTurn {
  readonly slice: SliceSpec;
  readonly moving: readonly number[];
  readonly startMs: number;
  readonly axis: THREE.Vector3;
  readonly angleRad: number;
}

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export class MixupAnimator {
  private readonly pivot = new THREE.Group();
  private queue: QueuedTurn[] = [];
  private active: ActiveTurn | null = null;
  onApplied: (move: MixupMove) => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private visuals: readonly MixupPieceVisual[],
    private state: MixupState,
  ) {
    root.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): MixupState {
    return this.state;
  }

  reset(visuals: readonly MixupPieceVisual[], state: MixupState): void {
    if (this.active) {
      for (const id of this.active.moving) {
        if (this.visuals[id]) this.root.add(this.visuals[id].group);
      }
    }
    this.queue = [];
    this.active = null;
    this.visuals = visuals;
    this.state = state;
    this.pivot.quaternion.identity();
    this.syncAll();
  }

  enqueue(move: MixupMove, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  clearQueue(): void {
    this.queue = [];
  }

  syncAll(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setPieceTransform(v, this.state.getPieceMatrix(v.pieceId));
    }
  }

  update(nowMs: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const slice = this.state.sliceMap.get(next.move.slice);
      if (!slice) return;

      const order = slice.stepOrder;
      const modSteps = ((next.move.steps % order) + order) % order;
      if (modSteps === 0) return;
      // A half turn goes round whichever way is open.
      const signedSteps = this.state.openWay(slice.id, modSteps > order / 2 ? modSteps - order : modSteps);

      const check = this.state.checkTurn(slice.id, signedSteps);
      if (!check.ok) return;

      const share = 0.6 + 0.4 * Math.min(1, Math.abs(signedSteps) / 2);
      const durationMs =
        (next.durationMs * share) / (1 + Math.min(this.queue.length, 6) * 0.35);

      const axVec: [number, number, number] =
        slice.axis === 0 ? [1, 0, 0] : slice.axis === 1 ? [0, 1, 0] : [0, 0, 1];
      const axis = new THREE.Vector3(...axVec);
      const angleRad = slice.cwSign * signedSteps * slice.stepTicks15 * (Math.PI / 12);

      this.pivot.quaternion.identity();
      for (const id of check.movingIndices) {
        this.pivot.attach(this.visuals[id].group);
      }

      this.active = {
        move: { slice: slice.id, steps: signedSteps },
        durationMs: Math.max(40, durationMs),
        slice,
        moving: check.movingIndices,
        startMs: nowMs,
        axis,
        angleRad,
      };
    }

    const act = this.active;
    const raw = (nowMs - act.startMs) / act.durationMs;
    const t = Math.min(1, Math.max(0, raw));
    this.pivot.quaternion.setFromAxisAngle(act.axis, act.angleRad * easeInOutCubic(t));

    if (t >= 1) {
      for (const id of act.moving) {
        this.root.add(this.visuals[id].group);
      }
      this.pivot.quaternion.identity();
      this.state.turn(act.move.slice, act.move.steps);
      this.syncAll();
      const applied = act.move;
      this.active = null;
      this.onApplied(applied);
    }
  }
}
