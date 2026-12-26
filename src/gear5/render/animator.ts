/**
 * Smooth real-time differential-gear animator for Geared 5×5×5:
 *   - Outer layer (+2) turns 180° smoothly around face normal `n`
 *   - Adjacent inner wing layer (+1) orbits at exact half speed = 90° around `n`
 *   - The 4 geared wing edges in layer (+1) spin 900° (2.5 full revolutions = 180° flip) in sync
 *     about their pivot-centered diagonal axles!
 */

import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { SPEC, TIMING } from '../config';
import {
  FACE_NORMAL,
  type GridCoord,
  PIECE_SLOTS,
  layerAlongFace,
  wingAxle,
  wingCarrierOri,
} from '../geometry';
import type { Move } from '../notation';
import { Gear5State } from '../state';
import type { Gear5Visuals } from './meshes';

interface ActiveAnim {
  readonly move: Move;
  readonly startMs: number;
  readonly durationMs: number;
}

const smoothstep = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

function mat3ToQuat(m: Mat3, out: THREE.Quaternion): THREE.Quaternion {
  const m4 = new THREE.Matrix4().set(
    m[0], m[1], m[2], 0,
    m[3], m[4], m[5], 0,
    m[6], m[7], m[8], 0,
    0, 0, 0, 1,
  );
  return out.setFromRotationMatrix(m4);
}

/** Exact pivot position for a pivot-centered wing piece at `grid` (non-wings sit at origin). */
export function wingPivotPos(grid: GridCoord): [number, number, number] {
  return [
    Math.abs(grid[0]) === 1 ? grid[0] * SPEC.wingCenter : 0,
    Math.abs(grid[1]) === 1 ? grid[1] * SPEC.wingCenter : 0,
    Math.abs(grid[2]) === 1 ? grid[2] * SPEC.wingCenter : 0,
  ];
}

export class Gear5Animator {
  private readonly visuals: Gear5Visuals;
  private state: Gear5State;
  private queue: { move: Move; speed: number }[] = [];
  private active: ActiveAnim | null = null;
  /** Called after each move has been applied. */
  onApplied: () => void = () => {};

  private readonly qBase = new THREE.Quaternion();
  private readonly qOuter = new THREE.Quaternion();
  private readonly qInner = new THREE.Quaternion();
  private readonly qSpin = new THREE.Quaternion();
  private readonly vAxis = new THREE.Vector3();
  private readonly vPos = new THREE.Vector3();

  constructor(visuals: Gear5Visuals, initial: Gear5State) {
    this.visuals = visuals;
    this.state = initial.clone();
    this.applyPose(this.state, null, 0);
  }

  getState(): Gear5State {
    return this.state;
  }

  isBusy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  enqueue(move: Move, speed = 1): void {
    this.queue.push({ move, speed: Math.max(0.25, speed) });
  }

  jumpTo(state: Gear5State): void {
    this.queue = [];
    this.active = null;
    this.state = state.clone();
    this.applyPose(this.state, null, 0);
  }

  preview(state: Gear5State, move: Move, progress: number): void {
    this.applyPose(state, move, smoothstep(progress));
  }

  update(now: number): void {
    if (this.active) {
      const u = (now - this.active.startMs) / Math.max(1, this.active.durationMs);
      if (u >= 1) {
        this.state = this.state.apply(this.active.move);
        this.active = null;
        this.applyPose(this.state, null, 0);
        this.onApplied();
      } else {
        this.applyPose(this.state, this.active.move, smoothstep(u));
        return;
      }
    }
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      const absSteps = Math.abs(next.move.steps);
      this.active = {
        move: next.move,
        startMs: now,
        durationMs: (TIMING.turnMs * (1 + (absSteps - 1) * 0.65)) / next.speed,
      };
      this.update(now);
    }
  }

  private applyPose(base: Gear5State, move: Move | null, frac: number): void {
    if (move) {
      const n = FACE_NORMAL[move.face];
      this.vAxis.set(n[0], n[1], n[2]);
      // CW turn = negative angle around outward normal n
      this.qOuter.setFromAxisAngle(this.vAxis, -move.steps * Math.PI * frac);
      this.qInner.setFromAxisAngle(this.vAxis, -move.steps * (Math.PI / 2) * frac);
    }

    for (let i = 0; i < base.pieces.length; i++) {
      const ps = base.pieces[i]!;
      const vis = this.visuals.pieces[i]!;
      const slotInfo = PIECE_SLOTS[ps.slot]!;
      const isWing = slotInfo.kind === 'wing';

      mat3ToQuat(ps.ori, this.qBase);
      if (isWing) {
        const [px, py, pz] = wingPivotPos(slotInfo.grid);
        this.vPos.set(px, py, pz);
      } else {
        this.vPos.set(0, 0, 0);
      }

      if (move) {
        const layer = layerAlongFace(slotInfo.grid, move.face);
        if (layer === 2) {
          vis.group.quaternion.copy(this.qOuter).multiply(this.qBase);
          if (isWing) {
            this.vPos.applyQuaternion(this.qOuter);
            if (vis.carrierGroup) {
              const home = PIECE_SLOTS[ps.pieceId]!;
              mat3ToQuat(wingCarrierOri(slotInfo.grid, home.grid, home.homeOri, ps.ori), this.qSpin);
              vis.carrierGroup.quaternion.copy(this.qOuter).multiply(this.qSpin);
            }
          }
          if (vis.pinionGroup) vis.pinionGroup.rotation.z = 0;
          vis.group.position.copy(this.vPos);
          continue;
        }
        if (layer === 1) {
          if (isWing) {
            // Exact 4:40 differential gear spin: +5π per 180° outer step (+900° = 2.5 rev = 180° flip!)
            const ax = wingAxle(slotInfo.grid, move.face);
            this.vAxis.set(ax[0], ax[1], ax[2]);
            this.qSpin.setFromAxisAngle(this.vAxis, move.steps * 5 * Math.PI * frac);
            vis.group.quaternion.copy(this.qInner).multiply(this.qSpin).multiply(this.qBase);
            // Wing pivot lies on the face axis n -> invariant under qInner!
            vis.group.position.copy(this.vPos);
            if (vis.carrierGroup) {
              const home = PIECE_SLOTS[ps.pieceId]!;
              mat3ToQuat(wingCarrierOri(slotInfo.grid, home.grid, home.homeOri, ps.ori), this.qSpin);
              vis.carrierGroup.quaternion.copy(this.qInner).multiply(this.qSpin);
            }
          } else {
            vis.group.quaternion.copy(this.qInner).multiply(this.qBase);
            vis.group.position.set(0, 0, 0);
            if (vis.pinionGroup) {
              // 51 pinion rolls +5π per 180° outer step (4-petal cross = 0° mod 90° on completion!)
              vis.pinionGroup.rotation.z = move.steps * 5 * Math.PI * frac;
            }
          }
          continue;
        }
      }

      vis.group.quaternion.copy(this.qBase);
      vis.group.position.copy(this.vPos);
      if (vis.pinionGroup) vis.pinionGroup.rotation.z = 0;
      if (isWing && vis.carrierGroup) {
        const home = PIECE_SLOTS[ps.pieceId]!;
        mat3ToQuat(wingCarrierOri(slotInfo.grid, home.grid, home.homeOri, ps.ori), this.qSpin);
        vis.carrierGroup.quaternion.copy(this.qSpin);
      }
    }
  }
}
