import * as THREE from 'three';
import { type PuppetMove, type PuppetState, TURN_AXIS_SPEC, moveAngleRad } from '../state';
import { type PuppetPieceVisual, setPieceTransform } from './meshes';

interface QueuedMove {
  readonly move: PuppetMove;
  readonly moving: readonly number[];
  readonly durationMs: number;
}

interface ActiveMove extends QueuedMove {
  readonly startMs: number;
  readonly axisVec: THREE.Vector3;
  readonly angleRad: number;
}

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export class PuppetAnimator {
  private readonly pivot = new THREE.Group();
  private queue: QueuedMove[] = [];
  private active: ActiveMove | null = null;
  onApplied: (move: PuppetMove) => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private visuals: readonly PuppetPieceVisual[],
    private state: PuppetState,
  ) {
    const C = state.coreCenter;
    this.pivot.position.set(C[0], C[1], C[2]);
    root.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): PuppetState {
    return this.state;
  }

  reset(visuals: readonly PuppetPieceVisual[], state: PuppetState): void {
    if (this.active) {
      for (const id of this.active.moving) this.root.add(this.visuals[id].group);
    }
    this.queue = [];
    this.active = null;
    this.visuals = visuals;
    this.state = state;
    const C = state.coreCenter;
    this.pivot.position.set(C[0], C[1], C[2]);
    this.pivot.quaternion.identity();
    this.syncAll();
  }

  enqueue(move: PuppetMove, moving: readonly number[], durationMs: number): void {
    this.queue.push({ move, moving, durationMs });
  }

  syncAll(): void {
    const C = this.state.coreCenter;
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setPieceTransform(v, this.state.matrix(v.pieceId), C);
    }
  }

  update(nowMs: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const spec = TURN_AXIS_SPEC[next.move.axis];
      const angleRad = moveAngleRad(next.move);
      const share = Math.abs(next.move.turns) === 2 ? 1.25 : 1;
      const durationMs =
        (next.durationMs * share) / (1 + Math.min(this.queue.length, 6) * 0.35);

      const axisVec = new THREE.Vector3(
        spec.axisIdx === 0 ? 1 : 0,
        spec.axisIdx === 1 ? 1 : 0,
        spec.axisIdx === 2 ? 1 : 0,
      );

      this.active = {
        ...next,
        durationMs,
        startMs: nowMs,
        axisVec,
        angleRad,
      };
      this.pivot.quaternion.identity();
      for (const id of this.active.moving) this.pivot.attach(this.visuals[id].group);
    }

    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (nowMs - a.startMs) / a.durationMs);
    this.pivot.quaternion.setFromAxisAngle(a.axisVec, a.angleRad * easeInOutCubic(t));

    if (t >= 1) {
      this.state.apply(a.move, false);
      this.pivot.quaternion.identity();
      for (const id of a.moving) this.root.add(this.visuals[id].group);
      this.active = null;
      this.syncAll();
      this.onApplied(a.move);
    }
  }
}
