import * as THREE from 'three';
import { type AxisId, CUBE_GROUP, boxCenter } from '../geometry';
import { drawnBox } from '../model';
import { type CuboidMove, CuboidState } from '../state';
import { type CuboidVisual, setPieceTransform } from './meshes';

const AXIS_VEC: Readonly<Record<AxisId, THREE.Vector3>> = {
  X: new THREE.Vector3(1, 0, 0),
  Y: new THREE.Vector3(0, 1, 0),
  Z: new THREE.Vector3(0, 0, 1),
};

interface ActiveTurn {
  readonly move: CuboidMove;
  readonly axisVec: THREE.Vector3;
  readonly angle: number;
  readonly moving: readonly number[];
  readonly duration: number;
  start: number;
}

const ease = (t: number) => 1 - (1 - t) ** 3;

/**
 * Queued smooth slice animator around the puzzle origin (0, 0, 0).
 * Every piece rotates rigidly around `slice.axis` and snaps onto exact integer AABB coordinates
 * when the turn completes.
 */
export class CuboidAnimator {
  private readonly queue: { move: CuboidMove; duration: number }[] = [];
  private active: ActiveTurn | null = null;
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpBaseQ = new THREE.Quaternion();
  private readonly tmpPos = new THREE.Vector3();
  private state: CuboidState;
  private visuals: readonly CuboidVisual[];

  onApplied?: () => void;

  constructor(visuals: readonly CuboidVisual[], initial: CuboidState) {
    this.visuals = visuals;
    this.state = initial.clone();
    this.snap();
  }

  get visualState(): CuboidState {
    return this.state;
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  enqueue(move: CuboidMove, duration: number): void {
    this.queue.push({ move, duration });
  }

  /** Replace the animated cuboid cleanly (used when switching between cuboid models). */
  rebind(visuals: readonly CuboidVisual[], state: CuboidState): void {
    this.queue.length = 0;
    this.active = null;
    this.visuals = visuals;
    this.state = state.clone();
    this.snap();
  }

  reset(state: CuboidState): void {
    this.queue.length = 0;
    this.active = null;
    this.state = state.clone();
    this.snap();
  }

  /** Freeze a single move at fraction `t` ∈ [0, 1] for inspection/screenshots (null to clear). */
  previewAt(move: CuboidMove | null, t = 0.5): void {
    this.queue.length = 0;
    this.active = null;
    this.snap();
    if (!move) return;
    const slice = this.state.sliceFor(move.token);
    const steps = CuboidState.rotSteps(slice, move.amount);
    const angle = steps * (Math.PI / 2) * t;
    const moving = this.state.movingPieces(move.token);
    this.applyAngle(AXIS_VEC[slice.axis], angle, moving);
  }

  update(now: number): void {
    if (!this.active && this.queue.length > 0) this.begin(now);
    this.advance(now);
  }

  private begin(start: number): void {
    const next = this.queue.shift()!;
    const slice = this.state.sliceFor(next.move.token);
    const steps = CuboidState.rotSteps(slice, next.move.amount);
    const moving = this.state.movingPieces(next.move.token);
    this.active = {
      move: next.move,
      axisVec: AXIS_VEC[slice.axis],
      angle: steps * (Math.PI / 2),
      moving,
      duration: next.duration,
      start,
    };
  }

  private advance(now: number): void {
    if (!this.active) return;

    const elapsed = now - this.active.start;
    const t = Math.min(1, elapsed / Math.max(1, this.active.duration));
    if (t >= 1) {
      const { moving, start, duration } = this.active;
      this.state.apply(this.active.move, false);
      this.active = null;
      this.snap(moving);
      this.onApplied?.();
      // The next turn starts when this one was due to end, so that a long scramble does not lose part of a frame at every turn.
      if (this.queue.length > 0) this.begin(Math.max(start + duration, now - 17));
    } else {
      this.applyAngle(this.active.axisVec, this.active.angle * ease(t), this.active.moving);
    }
  }

  /** Puts pieces where the state has them: all, or only those that have just turned. */
  private snap(pieces?: readonly number[]): void {
    const model = this.state.model;
    for (const v of pieces ? pieces.map((id) => this.visuals[id]) : this.visuals) {
      setPieceTransform(v, model, this.state.boxes[v.pieceId], this.state.ori[v.pieceId]);
    }
  }

  private applyAngle(axisVec: THREE.Vector3, angle: number, moving: readonly number[]): void {
    const model = this.state.model;
    const s = model.halfUnitScale;
    this.tmpQ.setFromAxisAngle(axisVec, angle);

    for (const id of moving) {
      const v = this.visuals[id];
      const [cx, cy, cz] = boxCenter(drawnBox(model, this.state.boxes[id]));
      this.tmpPos.set(cx * s, cy * s, cz * s).applyQuaternion(this.tmpQ);
      v.group.position.copy(this.tmpPos);

      const [qx, qy, qz, qw] = CUBE_GROUP.quats[this.state.ori[id]];
      this.tmpBaseQ.set(qx, qy, qz, qw);
      v.group.quaternion.copy(this.tmpQ).multiply(this.tmpBaseQ);
      v.place?.();
    }
  }
}
