/**
 * Smooth 3-phase mechanical animator for Gear Shift:
 *   - Face turns (`U, D, F, B, L, R`): smoothly pull apart along the face's split axis ->
 *     spin the 4 meshed gears of that face -> smoothly push back together (unless the user has
 *     locked that split axis open!).
 *   - Coupled closed turns (`G`): close if currently split, then spin all 8 gears simultaneously.
 *   - Interactive split toggle (`setSplitAxis('x' | 'y' | 'z' | null)`): smoothly glides halves
 *     open/closed so you can watch the 3-axis sliding core and spin faces rapidly while separated!
 */

import * as THREE from 'three';
import { SPEC, TIMING } from '../config';
import {
  AXIS_VECTOR,
  CORNERS,
  FACE_SPLIT_AXIS,
  type SplitAxis,
  cornerHalfSign,
  cornerSpinAngle,
} from '../geometry';
import type { Move } from '../notation';
import { GearShiftState, moveCornerIndices } from '../state';
import type { CornerVisual } from './meshes';

interface ActiveMove {
  readonly move: Move;
  readonly startMs: number;
  readonly pullMs: number;
  readonly spinMs: number;
  readonly pushMs: number;
  readonly splitAxis: SplitAxis | null;
  readonly keepSplitAfter: boolean;
  readonly startSplitAxis: SplitAxis | null;
  readonly startSplitFrac: number;
}

interface ActiveSplit {
  readonly fromAxis: SplitAxis | null;
  readonly fromFrac: number;
  readonly toAxis: SplitAxis | null;
  readonly startMs: number;
  readonly durationMs: number;
}

const smoothstep = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

export class GearShiftAnimator {
  private readonly visuals: readonly CornerVisual[];
  private state: GearShiftState;
  private queue: { move: Move; speed: number }[] = [];
  /** Called after each move has been applied. */
  onApplied: () => void = () => {};
  private activeMove: ActiveMove | null = null;
  private activeSplit: ActiveSplit | null = null;
  private holdSplitAxis: SplitAxis | null = null;
  private curSplitAxis: SplitAxis | null = null;
  private curSplitFrac = 0;

  private readonly tmpAxis = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(visuals: readonly CornerVisual[], initial: GearShiftState) {
    this.visuals = visuals;
    this.state = initial.clone();
    this.applyPose(this.state, null, 0, null, 0);
  }

  getState(): GearShiftState {
    return this.state;
  }

  getHoldSplitAxis(): SplitAxis | null {
    return this.holdSplitAxis;
  }

  isBusy(): boolean {
    return this.activeMove !== null || this.queue.length > 0;
  }

  enqueue(move: Move, speed = 1): void {
    this.queue.push({ move, speed: Math.max(0.25, speed) });
  }

  /** Toggle or change the user-held split axis (smoothly animates when idle). */
  setHoldSplitAxis(axis: SplitAxis | null, now = performance.now()): void {
    if (this.holdSplitAxis === axis) return;
    this.holdSplitAxis = axis;
    if (!this.activeMove && this.queue.length === 0) {
      this.activeSplit = {
        fromAxis: this.curSplitAxis,
        fromFrac: this.curSplitFrac,
        toAxis: axis,
        startMs: now,
        durationMs: TIMING.splitToggleMs,
      };
    }
  }

  /** Jump immediately to a target state & split pose (cancelling queued animations). */
  jumpTo(state: GearShiftState, splitAxis: SplitAxis | null = this.holdSplitAxis): void {
    this.queue = [];
    this.activeMove = null;
    this.activeSplit = null;
    this.state = state.clone();
    this.holdSplitAxis = splitAxis;
    this.curSplitAxis = splitAxis;
    this.curSplitFrac = splitAxis ? 1 : 0;
    this.applyPose(this.state, null, 0, this.curSplitAxis, this.curSplitFrac);
  }

  /** Preview an exact mid-move frame (0..1) without mutating queued animations (used for tests/renders). */
  preview(state: GearShiftState, move: Move, progress: number): void {
    const p = Math.max(0, Math.min(1, progress));
    const axis = move.target === 'G' ? null : FACE_SPLIT_AXIS[move.target];
    let splitFrac = 0;
    let spinFrac = 0;
    if (axis) {
      if (p < 0.24) {
        splitFrac = smoothstep(p / 0.24);
        spinFrac = 0;
      } else if (p < 0.76) {
        splitFrac = 1;
        spinFrac = smoothstep((p - 0.24) / 0.52);
      } else {
        splitFrac = 1 - smoothstep((p - 0.76) / 0.24);
        spinFrac = 1;
      }
    } else {
      spinFrac = smoothstep(p);
    }
    this.applyPose(state, move, spinFrac, axis, splitFrac);
  }

  update(now: number): void {
    if (this.activeMove) {
      const m = this.activeMove;
      const elapsed = now - m.startMs;
      const total = m.pullMs + m.spinMs + m.pushMs;

      if (elapsed >= total) {
        this.state = this.state.apply(m.move);
        this.curSplitAxis = m.keepSplitAfter ? m.splitAxis : null;
        this.curSplitFrac = m.keepSplitAfter && m.splitAxis ? 1 : 0;
        this.activeMove = null;
        this.applyPose(this.state, null, 0, this.curSplitAxis, this.curSplitFrac);
        this.onApplied();
      } else {
        let splitAxis: SplitAxis | null = m.splitAxis;
        let splitFrac = 0;
        let spinFrac = 0;

        if (elapsed < m.pullMs) {
          const u = m.pullMs > 0 ? smoothstep(elapsed / m.pullMs) : 1;
          if (m.startSplitAxis && m.startSplitAxis !== m.splitAxis && m.startSplitFrac > 0) {
            // Two-stage transition: close old axis in first half, open new axis in second half
            if (u < 0.5) {
              splitAxis = m.startSplitAxis;
              splitFrac = m.startSplitFrac * (1 - u * 2);
            } else {
              splitAxis = m.splitAxis;
              splitFrac = m.splitAxis ? (u - 0.5) * 2 : 0;
            }
          } else if (m.splitAxis) {
            splitAxis = m.splitAxis;
            splitFrac = m.startSplitFrac + (1 - m.startSplitFrac) * u;
          } else {
            splitAxis = m.startSplitAxis;
            splitFrac = m.startSplitFrac * (1 - u);
          }
          spinFrac = 0;
        } else if (elapsed < m.pullMs + m.spinMs) {
          splitAxis = m.splitAxis;
          splitFrac = m.splitAxis ? 1 : 0;
          spinFrac = m.spinMs > 0 ? smoothstep((elapsed - m.pullMs) / m.spinMs) : 1;
        } else {
          splitAxis = m.splitAxis;
          const u = m.pushMs > 0 ? smoothstep((elapsed - m.pullMs - m.spinMs) / m.pushMs) : 1;
          splitFrac = m.splitAxis ? (m.keepSplitAfter ? 1 : 1 - u) : 0;
          spinFrac = 1;
        }

        this.curSplitAxis = splitFrac > 1e-4 ? splitAxis : null;
        this.curSplitFrac = splitFrac;
        this.applyPose(this.state, m.move, spinFrac, this.curSplitAxis, this.curSplitFrac);
        return;
      }
    }

    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.activeSplit = null;
      const splitAxis = next.move.target === 'G' ? null : FACE_SPLIT_AXIS[next.move.target];
      const nextQueued = this.queue[0];
      const nextNeedsSameAxis =
        nextQueued !== undefined &&
        nextQueued.move.target !== 'G' &&
        FACE_SPLIT_AXIS[nextQueued.move.target] === splitAxis;
      const keepSplitAfter =
        splitAxis !== null && (this.holdSplitAxis === splitAxis || nextNeedsSameAxis);

      const alreadyOpenSame = this.curSplitAxis === splitAxis && this.curSplitFrac >= 0.99;
      const alreadyClosedForG = splitAxis === null && this.curSplitFrac <= 0.01;
      const needPull = !(alreadyOpenSame || alreadyClosedForG);
      const switchingAxes =
        this.curSplitAxis !== null && splitAxis !== null && this.curSplitAxis !== splitAxis;

      const invSpeed = 1 / next.speed;
      const pullMs = needPull
        ? (switchingAxes ? TIMING.pullMs * 1.65 : TIMING.pullMs) * invSpeed
        : 0;
      const absSteps = Math.abs(next.move.amount);
      const spinMs =
        (TIMING.spinStepMs + Math.max(0, absSteps - 1) * TIMING.spinMultiExtraMs) * invSpeed;
      const pushMs = splitAxis !== null && !keepSplitAfter ? TIMING.pushMs * invSpeed : 0;

      this.activeMove = {
        move: next.move,
        startMs: now,
        pullMs,
        spinMs,
        pushMs,
        splitAxis,
        keepSplitAfter,
        startSplitAxis: this.curSplitAxis,
        startSplitFrac: this.curSplitFrac,
      };
      this.update(now);
      return;
    }

    // If idle and holdSplitAxis doesn't match current pose, glide to holdSplitAxis
    if (!this.activeSplit && this.curSplitAxis !== this.holdSplitAxis) {
      this.activeSplit = {
        fromAxis: this.curSplitAxis,
        fromFrac: this.curSplitFrac,
        toAxis: this.holdSplitAxis,
        startMs: now,
        durationMs: TIMING.splitToggleMs,
      };
    }

    if (this.activeSplit) {
      const s = this.activeSplit;
      const u = Math.min(1, (now - s.startMs) / Math.max(1, s.durationMs));
      const e = smoothstep(u);
      if (s.fromAxis && s.toAxis && s.fromAxis !== s.toAxis) {
        if (e < 0.5) {
          this.curSplitAxis = s.fromAxis;
          this.curSplitFrac = s.fromFrac * (1 - e * 2);
        } else {
          this.curSplitAxis = s.toAxis;
          this.curSplitFrac = (e - 0.5) * 2;
        }
      } else if (s.toAxis) {
        this.curSplitAxis = s.toAxis;
        this.curSplitFrac = s.fromFrac + (1 - s.fromFrac) * e;
      } else {
        this.curSplitAxis = e < 1 ? s.fromAxis : null;
        this.curSplitFrac = s.fromFrac * (1 - e);
      }
      this.applyPose(this.state, null, 0, this.curSplitAxis, this.curSplitFrac);
      if (u >= 1) this.activeSplit = null;
    }
  }

  private applyPose(
    base: GearShiftState,
    move: Move | null,
    spinFrac: number,
    splitAxis: SplitAxis | null,
    splitFrac: number,
  ): void {
    const movingSet = move ? new Set(moveCornerIndices(move.target)) : null;
    const splitVec = splitAxis ? AXIS_VECTOR[splitAxis] : null;
    const offset = SPEC.splitHalfOffset * splitFrac;

    for (let i = 0; i < 8; i++) {
      const vis = this.visuals[i]!;
      const slot = CORNERS[i]!;
      let angle = base.cornerAngle(i);
      if (move && movingSet?.has(i)) {
        angle += cornerSpinAngle(i, move.amount * spinFrac);
      }
      this.tmpAxis.set(slot.axis[0], slot.axis[1], slot.axis[2]);
      this.tmpQuat.setFromAxisAngle(this.tmpAxis, angle);
      vis.group.quaternion.copy(this.tmpQuat);

      if (splitAxis && splitVec) {
        const s = cornerHalfSign(i, splitAxis) * offset;
        vis.group.position.set(splitVec[0] * s, splitVec[1] * s, splitVec[2] * s);
      } else {
        vis.group.position.set(0, 0, 0);
      }
    }
  }
}
