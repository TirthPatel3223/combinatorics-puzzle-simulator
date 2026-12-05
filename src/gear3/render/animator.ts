import * as THREE from 'three';
import { FACE_NORMAL } from '../geometry';
import { GEAR_SPIN_PER_HALF_RAD, type Gear3Move, QUARTER_RAD, SLICE_RATIO } from '../moves';
import type { Gear3State } from '../state';
import { type Gear3Visual, setGroupMatrix } from './meshes';

interface Queued {
  readonly move: Gear3Move;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly geared: boolean;
  readonly layer: readonly number[];
  readonly slice: readonly number[];
  readonly baseFrom: ReadonlyMap<number, THREE.Quaternion>;
  readonly cogFrom: ReadonlyMap<number, THREE.Quaternion>;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Prototype UF edge outward radial axle `(0, 1, 1) / √2`. */
const PROTO_EDGE_AXIS = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2);
const qTurn = new THREE.Quaternion();
const qSpin = new THREE.Quaternion();

/**
 * Exact real-time differential gear animator for the Unified 3×3×3 Gear Family.
 *
 * During a geared turn (e.g. `R2` = 180° CW):
 *  - The outer face layer rotates by `-180° · e` around the face's outward normal.
 *  - The parallel middle slice rotates in the same direction at half speed (`-90° · e`).
 *  - Each geared edge cog in that middle slice simultaneously spins `+300° · e` CCW seen from
 *    outside (`+5π/3 · e` right-handed about its own outward radial axle), maintaining exact
 *    20:6 conjugate tooth mesh with the turning corner ring throughout the entire animation!
 */
export class Gear3Animator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  onApplied: (m: Gear3Move) => void = () => {};

  constructor(
    private visuals: readonly Gear3Visual[],
    private state: Gear3State,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): Gear3State {
    return this.state;
  }

  rebind(visuals: readonly Gear3Visual[], state: Gear3State): void {
    this.visuals = visuals;
    this.reset(state);
  }

  reset(state: Gear3State): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  enqueue(move: Gear3Move, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  syncAll(): void {
    for (const v of this.visuals) {
      setGroupMatrix(v.baseGroup, this.state.baseMatrix(v.pieceId));
      if (v.cogGroup) {
        setGroupMatrix(v.cogGroup, this.state.cogMatrix(v.edgeIndex));
      }
    }
  }

  /**
   * Freeze `move` at progress `t ∈ [0, 1]` (linear, no easing) for mid-turn gear mesh inspection!
   * Pass `null` to snap back to the current resting state.
   */
  previewAt(move: Gear3Move | null, t = 0.5): void {
    this.syncAll();
    if (!move) return;
    const { layer, slice, geared } = this.state.movingParts(move.face);
    const axis = new THREE.Vector3(...FACE_NORMAL[move.face]);
    const outerAngle = -QUARTER_RAD * move.amount * t;
    qTurn.setFromAxisAngle(axis, outerAngle);
    for (const id of layer) {
      const v = this.visuals[id];
      v.baseGroup.quaternion.premultiply(qTurn);
      if (v.cogGroup) v.cogGroup.quaternion.premultiply(qTurn);
    }
    if (geared && slice.length > 0) {
      const sliceAngle = outerAngle * SLICE_RATIO;
      const halfTurns = move.amount / 2;
      const cogSpinAngle = GEAR_SPIN_PER_HALF_RAD * halfTurns * t;
      qTurn.setFromAxisAngle(axis, sliceAngle);
      qSpin.setFromAxisAngle(PROTO_EDGE_AXIS, cogSpinAngle);
      for (const id of slice) {
        const v = this.visuals[id];
        v.baseGroup.quaternion.premultiply(qTurn);
        if (v.cogGroup) {
          // Local post-multiply spins around PROTO_EDGE_AXIS (aligned with world outward radial axle!),
          // then premultiply orbits the cog with the middle slice.
          v.cogGroup.quaternion.multiply(qSpin).premultiply(qTurn);
        }
      }
    }
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const { layer, slice, geared } = this.state.movingParts(next.move.face);
      const baseFrom = new Map<number, THREE.Quaternion>();
      const cogFrom = new Map<number, THREE.Quaternion>();
      for (const id of [...layer, ...slice]) {
        const v = this.visuals[id];
        baseFrom.set(id, v.baseGroup.quaternion.clone());
        if (v.cogGroup) cogFrom.set(id, v.cogGroup.quaternion.clone());
      }
      const steps = geared ? Math.abs(next.move.amount) / 2 : Math.abs(next.move.amount);
      const durationMs =
        (next.durationMs * (0.72 + 0.28 * steps)) / (1 + Math.min(this.queue.length, 6) * 0.35);
      const axis = new THREE.Vector3(...FACE_NORMAL[next.move.face]);
      this.active = { ...next, durationMs, start: now, axis, geared, layer, slice, baseFrom, cogFrom };
    }

    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
    const e = ease(t);
    const outerAngle = -QUARTER_RAD * a.move.amount * e;

    qTurn.setFromAxisAngle(a.axis, outerAngle);
    for (const id of a.layer) {
      const v = this.visuals[id];
      v.baseGroup.quaternion.copy(qTurn).multiply(a.baseFrom.get(id)!);
      if (v.cogGroup) v.cogGroup.quaternion.copy(qTurn).multiply(a.cogFrom.get(id)!);
    }

    if (a.geared && a.slice.length > 0) {
      const sliceAngle = outerAngle * SLICE_RATIO;
      const halfTurns = a.move.amount / 2;
      const cogSpinAngle = GEAR_SPIN_PER_HALF_RAD * halfTurns * e;
      qTurn.setFromAxisAngle(a.axis, sliceAngle);
      qSpin.setFromAxisAngle(PROTO_EDGE_AXIS, cogSpinAngle);
      for (const id of a.slice) {
        const v = this.visuals[id];
        v.baseGroup.quaternion.copy(qTurn).multiply(a.baseFrom.get(id)!);
        if (v.cogGroup) {
          v.cogGroup.quaternion.copy(a.cogFrom.get(id)!).multiply(qSpin).premultiply(qTurn);
        }
      }
    }

    if (t >= 1) {
      this.state.apply(a.move);
      this.active = null;
      this.syncAll();
      this.onApplied(a.move);
    }
  }
}
