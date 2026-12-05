/**
 * Exact discrete state engine for Bram & Oskar Gear 2×2 (Original 20:7) & Gear 2×2 Plus (20:6 + sliders).
 *
 * State:
 *   - 8 corners: each stores its current slot (0..7) and exact proper Mat3 orientation.
 *   - 8 equatorial gears (with their attached slider carriers on Plus):
 *       - `slot`: current equatorial slot 0..7
 *       - `spin`: discrete half-tooth spin step modulo `spec.spinMod` (14 on 7T, 12 on 6T).
 *         Home pose uses the `FL` prototype (`spin = 0` on even slots 0,2,4,6; `spin = spinFlipHalfTurn`
 *         on odd slots 1,3,5,7 so odd-slot gears are rotated 180° to sit flush on the right side of each face!).
 *       - `flipped`: boolean carrier flip around the gear's radial axle. On Plus, even slots start
 *         `flipped = false` (slider on +φ inner-seam side) and odd slots start `flipped = true`
 *         (slider on -φ inner-seam side). Every R2/L2/F2/B2 toggles `flipped` on the 4 affected gears!
 *   - `beltPhase`: 0 (Even/solved: gears at ±27° on Plus) or 1 (Odd: gears at ±18° after an odd number
 *     of 90° U/D turns). Toggles on every 90° U or D quarter-turn!
 *
 * Every move maintains exact conjugate 20:7 / 20:6 spherical bevel meshing on both U and D corner racks.
 */

import { type Mat3, mat3Mul, mat3Vec } from '../puzzle/vec';
import { BRAM_SPECS, type BramGearSpec, type BramVariant } from './config';
import {
  CORNER_SLOTS,
  D4_SYMMETRIES,
  GEAR_SLOTS,
  MAT_RX_180,
  MAT_RY_CCW,
  MAT_RY_CW,
  MAT_RZ_180,
  cornerOnFace,
  findCornerSlot,
  findGearSlot,
  gearOnSideFace,
} from './geometry';
import { type Move, isSideFace } from './notation';

export interface CornerPieceState {
  readonly pieceId: number;
  readonly slot: number;
  /** Exact 3D rotation mapping the solved prototype UFR corner to this corner's current pose. */
  readonly ori: Mat3;
}

export interface GearPieceState {
  readonly pieceId: number;
  readonly slot: number;
  /** Discrete spin index in [0, spec.spinMod - 1] relative to the FL gear prototype (odd home = spinFlipHalfTurn). */
  readonly spin: number;
  /** Carrier 180° flip about outward radial axle (even home = false, odd home = true on Plus). */
  readonly flipped: boolean;
}

function mat3Eq(a: Mat3, b: Mat3): boolean {
  for (let i = 0; i < 9; i++) if (Math.abs(a[i]! - b[i]!) > 1e-4) return false;
  return true;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export class BramGear2State {
  readonly variant: BramVariant;
  readonly spec: BramGearSpec;
  readonly corners: readonly CornerPieceState[];
  readonly gears: readonly GearPieceState[];
  /** 0 = Even belt phase (solved), 1 = Odd belt phase (after an odd number of 90° U/D turns). */
  readonly beltPhase: 0 | 1;

  private constructor(
    variant: BramVariant,
    corners: readonly CornerPieceState[],
    gears: readonly GearPieceState[],
    beltPhase: 0 | 1,
  ) {
    this.variant = variant;
    this.spec = BRAM_SPECS[variant];
    this.corners = corners;
    this.gears = gears;
    this.beltPhase = beltPhase;
  }

  static solved(variant: BramVariant): BramGear2State {
    const spec = BRAM_SPECS[variant];
    const corners: CornerPieceState[] = CORNER_SLOTS.map((c) => ({
      pieceId: c.id,
      slot: c.id,
      ori: c.homeOri,
    }));
    const gears: GearPieceState[] = GEAR_SLOTS.map((g) => ({
      pieceId: g.id,
      slot: g.id,
      // Both Original (20:7) and Plus (20:6) use the FL prototype: even slots start at 0°,
      // odd slots start rotated 180° (spinFlipHalfTurn) so the cube-sliced face sits flush on the right half!
      spin: g.odd ? spec.spinFlipHalfTurn : 0,
      flipped: g.odd,
    }));
    return new BramGear2State(variant, corners, gears, 0);
  }

  clone(): BramGear2State {
    return new BramGear2State(
      this.variant,
      this.corners.map((c) => ({ ...c, ori: [...c.ori] as Mat3 })),
      this.gears.map((g) => ({ ...g })),
      this.beltPhase,
    );
  }

  /** Apply a single atomic step: 90° CW/CCW on U/D, or 180° on R/L/F/B. */
  private applyQuarterOrHalf(move: Move): BramGear2State {
    const { spec } = this;
    if (isSideFace(move.face)) {
      const halfTurns = Math.abs(Math.round(move.amount / 2));
      if (halfTurns % 2 === 0) return this;
      const rot = move.face === 'R' || move.face === 'L' ? MAT_RX_180 : MAT_RZ_180;
      const nextCorners = this.corners.map((c) => {
        if (!cornerOnFace(c.slot, move.face)) return c;
        const pos = mat3Vec(rot, [...CORNER_SLOTS[c.slot]!.signs]);
        return {
          pieceId: c.pieceId,
          slot: findCornerSlot(pos),
          ori: mat3Mul(rot, c.ori),
        };
      });
      const nextGears = this.gears.map((g) => {
        if (!gearOnSideFace(g.slot, move.face as 'R' | 'L' | 'F' | 'B')) return g;
        const newAxle = mat3Vec(rot, GEAR_SLOTS[g.slot]!.axle);
        return {
          pieceId: g.pieceId,
          slot: findGearSlot(newAxle),
          // 180° side flip rotates both the gear wheel and its slider carrier 180° about its radial axle!
          spin: mod(g.spin + spec.spinFlipHalfTurn, spec.spinMod),
          flipped: !g.flipped,
        };
      });
      return new BramGear2State(this.variant, nextCorners, nextGears, this.beltPhase);
    }

    // Geared axis U or D: decompose into signed quarter turns (+1 CW, -1 CCW)
    let cur: BramGear2State = this;
    const steps = Math.abs(move.amount);
    const dir = move.amount > 0 ? 1 : -1;
    const isU = move.face === 'U';
    // U CW = -90° around +Y (MAT_RY_CW); D CW = +90° around +Y (MAT_RY_CCW)
    const rotY = (isU ? dir > 0 : dir < 0) ? MAT_RY_CW : MAT_RY_CCW;
    // Equatorial orbit: -1 slot for -45° around +Y (U CW / D CCW), +1 slot for +45° (U CCW / D CW)
    const slotDelta = (isU ? dir > 0 : dir < 0) ? -1 : 1;
    // Gear spin: +5 half-teeth (+2.5 teeth CCW) for both U CW and D CW (so U D' has zero spin = rigid y!)
    const spinDelta = dir * spec.spinStepPerQuarter;

    for (let s = 0; s < steps; s++) {
      const nextCorners = cur.corners.map((c) => {
        if (!cornerOnFace(c.slot, move.face)) return c;
        const pos = mat3Vec(rotY, [...CORNER_SLOTS[c.slot]!.signs]);
        return {
          pieceId: c.pieceId,
          slot: findCornerSlot(pos),
          ori: mat3Mul(rotY, c.ori),
        };
      });
      const nextGears = cur.gears.map((g) => ({
        pieceId: g.pieceId,
        slot: mod(g.slot + slotDelta, 8),
        spin: mod(g.spin + spinDelta, spec.spinMod),
        flipped: g.flipped,
      }));
      const nextPhase: 0 | 1 = cur.beltPhase === 0 ? 1 : 0;
      cur = new BramGear2State(this.variant, nextCorners, nextGears, nextPhase);
    }
    return cur;
  }

  apply(move: Move): BramGear2State {
    return this.applyQuarterOrHalf(move);
  }

  applySequence(moves: readonly Move[]): BramGear2State {
    let s: BramGear2State = this;
    for (const m of moves) s = s.apply(m);
    return s;
  }

  /**
   * Exact solved check modulo the 8 rigid D4 whole-cube symmetries (U D', R2 L2, F2 B2).
   * Verifies every corner position & orientation, belt phase (must be 0 = flush),
   * every gear slot & exact spin orientation, and (on Plus) every slider's exact side/flip state!
   */
  isSolved(): boolean {
    if (this.beltPhase !== 0) return false;
    const solved = BramGear2State.solved(this.variant);
    const { spec } = this;

    outer: for (const sym of D4_SYMMETRIES) {
      // Check all 8 corners match sym * solved
      for (let i = 0; i < 8; i++) {
        const sc = solved.corners[i]!;
        const c = this.corners[i]!;
        const targetPos = mat3Vec(sym.mat, [...CORNER_SLOTS[sc.slot]!.signs]);
        if (c.slot !== findCornerSlot(targetPos)) continue outer;
        const targetOri = mat3Mul(sym.mat, sc.ori);
        if (!mat3Eq(c.ori, targetOri)) continue outer;
      }
      // Check all 8 gears (+ sliders) match sym * solved
      for (let i = 0; i < 8; i++) {
        const sg = solved.gears[i]!;
        const g = this.gears[i]!;
        const targetAxle = mat3Vec(sym.mat, GEAR_SLOTS[sg.slot]!.axle);
        const targetSlot = findGearSlot(targetAxle);
        if (g.slot !== targetSlot) continue outer;
        const targetSpin = sym.flipped
          ? mod(sg.spin + spec.spinFlipHalfTurn, spec.spinMod)
          : sg.spin;
        if (g.spin !== targetSpin) continue outer;
        const targetFlipped = sym.flipped ? !sg.flipped : sg.flipped;
        if (this.spec.hasExposedSliders && g.flipped !== targetFlipped) continue outer;
      }
      return true;
    }
    return false;
  }

  /** Gear's continuous spin angle (radians, CCW around outward axle) relative to FL prototype. */
  gearSpinAngle(gearPieceId: number): number {
    const g = this.gears[gearPieceId]!;
    return (g.spin * (2 * Math.PI)) / this.spec.spinMod;
  }

  /** Count how many gears sit flush with their current slot's cube face (0..8). */
  alignedGears(): number {
    if (this.beltPhase !== 0 && this.spec.hasExposedSliders) return 0;
    let n = 0;
    for (const g of this.gears) {
      const slot = GEAR_SLOTS[g.slot]!;
      const expectedSpin = slot.odd ? this.spec.spinFlipHalfTurn : 0;
      const expectedFlip = slot.odd;
      if (g.spin === expectedSpin && (!this.spec.hasExposedSliders || g.flipped === expectedFlip)) n++;
    }
    return n;
  }

  /** Return gear pieceId currently occupying each equatorial slot 0..7. */
  gearAtSlot(): number[] {
    const out = new Array<number>(8);
    for (const g of this.gears) out[g.slot] = g.pieceId;
    return out;
  }

  /** Return corner pieceId currently occupying each corner slot 0..7. */
  cornerAtSlot(): number[] {
    const out = new Array<number>(8);
    for (const c of this.corners) out[c.slot] = c.pieceId;
    return out;
  }
}
