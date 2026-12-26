/**
 * Smooth real-time gear-meshed animator for Bram & Oskar Gear 2×2 (Original 20:7 & Plus 20:6).
 *
 * - Geared U/D turns: corner layer rotates 90° while the 8-gear equatorial belt orbits 45°
 *   (transitioning cleanly between Even ±27° and Odd ±18° phases on Plus) and every gear wheel
 *   spins smoothly in exact bevel-mesh sync (+5/14 on Original, +5/12 on Plus) while slider
 *   carriers orbit rigidly without spinning!
 * - Side R2/L2/F2/B2 turns: 4 corners + 4 gears (+ 4 sliders on Plus) rotate rigidly 180° around
 *   the side face axis!
 */

import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { TIMING } from '../config';
import {
  FACE_NORMAL,
  cornerOnFace,
  gearOnSideFace,
  gearSlotAzimuth,
} from '../geometry';
import { type Move, isSideFace } from '../notation';
import { BramGear2State } from '../state';
import type { BramGear2Visuals } from './meshes';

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

/** Carrier basis rotation mapping FL local (x_g, y_g, z_g) onto equatorial azimuth (+ optional 180° flip). */
function gearSlotQuat(azimuth: number, flipped: boolean, out: THREE.Quaternion): THREE.Quaternion {
  const s = Math.sin(azimuth);
  const c = Math.cos(azimuth);
  const f = flipped ? -1 : 1;
  const m4 = new THREE.Matrix4().set(
    c * f, 0, s, 0,
    0, f, 0, 0,
    -s * f, 0, c, 0,
    0, 0, 0, 1,
  );
  return out.setFromRotationMatrix(m4);
}

export class BramGear2Animator {
  private readonly visuals: BramGear2Visuals;
  private state: BramGear2State;
  private queue: { move: Move; speed: number }[] = [];
  private active: ActiveAnim | null = null;
  /** Called after each move has been applied. */
  onApplied: () => void = () => {};

  private readonly qBase = new THREE.Quaternion();
  private readonly qDelta = new THREE.Quaternion();
  private readonly vAxis = new THREE.Vector3();

  constructor(visuals: BramGear2Visuals, initial: BramGear2State) {
    this.visuals = visuals;
    this.state = initial.clone();
    this.applyPose(this.state, null, 0);
  }

  getState(): BramGear2State {
    return this.state;
  }

  isBusy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  enqueue(move: Move, speed = 1): void {
    this.queue.push({ move, speed: Math.max(0.25, speed) });
  }

  jumpTo(state: BramGear2State): void {
    this.queue = [];
    this.active = null;
    this.state = state.clone();
    this.applyPose(this.state, null, 0);
  }

  preview(state: BramGear2State, move: Move, progress: number): void {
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
      const absAmt = Math.abs(next.move.amount);
      const baseMs = isSideFace(next.move.face)
        ? TIMING.halfMs
        : TIMING.quarterMs + Math.max(0, absAmt - 1) * 110;
      this.active = {
        move: next.move,
        startMs: now,
        durationMs: baseMs / next.speed,
      };
      this.update(now);
    }
  }

  private applyPose(base: BramGear2State, move: Move | null, frac: number): void {
    const { spec } = base;

    // 1. Corners
    for (let i = 0; i < 8; i++) {
      const cState = base.corners[i]!;
      const vis = this.visuals.corners[i]!;
      mat3ToQuat(cState.ori, this.qBase);
      if (move && cornerOnFace(cState.slot, move.face)) {
        const n = FACE_NORMAL[move.face];
        const angle = -move.amount * (Math.PI / 2) * frac;
        this.vAxis.set(n[0], n[1], n[2]);
        this.qDelta.setFromAxisAngle(this.vAxis, angle);
        vis.group.quaternion.copy(this.qDelta).multiply(this.qBase);
      } else {
        vis.group.quaternion.copy(this.qBase);
      }
    }

    // 2. Equatorial gears (+ attached non-spinning curved slider carriers on Plus!)
    for (let i = 0; i < 8; i++) {
      const gState = base.gears[i]!;
      const vis = this.visuals.gears[i]!;
      const az = gearSlotAzimuth(base.variant, gState.slot, base.beltPhase);
      gearSlotQuat(az, gState.flipped, this.qBase);

      // carrierGroup already applies `flipped` (180° about z_g), so subtract spinFlipHalfTurn
      // when flipped to avoid double-counting the 180° carrier flip!
      const effectiveWheelSpin = gState.flipped
        ? ((gState.spin - spec.spinFlipHalfTurn) % spec.spinMod + spec.spinMod) % spec.spinMod
        : gState.spin;
      let wheelAngle = (effectiveWheelSpin * (2 * Math.PI)) / spec.spinMod;

      if (move) {
        if (isSideFace(move.face)) {
          if (gearOnSideFace(gState.slot, move.face)) {
            const n = FACE_NORMAL[move.face];
            const angle = -move.amount * (Math.PI / 2) * frac;
            this.vAxis.set(n[0], n[1], n[2]);
            this.qDelta.setFromAxisAngle(this.vAxis, angle);
            vis.carrierGroup.quaternion.copy(this.qDelta).multiply(this.qBase);
          } else {
            vis.carrierGroup.quaternion.copy(this.qBase);
          }
        } else {
          // Geared U or D turn: equatorial belt orbits rigidly at half speed (±45° per 90° turn) around +Y!
          const isU = move.face === 'U';
          const orbitAngle = (isU ? -1 : 1) * move.amount * (Math.PI / 4) * frac;
          this.vAxis.set(0, 1, 0);
          this.qDelta.setFromAxisAngle(this.vAxis, orbitAngle);
          vis.carrierGroup.quaternion.copy(this.qDelta).multiply(this.qBase);

          // Every gear wheel spins in exact bevel mesh sync about its outward radial +Z axle!
          wheelAngle += move.amount * spec.spinStepPerQuarter * ((2 * Math.PI) / spec.spinMod) * frac;
        }
      } else {
        vis.carrierGroup.quaternion.copy(this.qBase);
      }

      this.vAxis.set(0, 0, 1);
      vis.wheelGroup.quaternion.setFromAxisAngle(this.vAxis, wheelAngle);
    }
  }
}
