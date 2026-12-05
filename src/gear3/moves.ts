import { CUBE_GROUP, FACE_AXIS, FACE_QUARTER_ROT, type Face, UF_FRAME } from './geometry';
import { type Mat3, mat3Mul } from '../puzzle/vec';

/**
 * Exact kinematics for the Unified 3×3×3 Gear Family.
 *
 * All face moves are expressed in quarter-turn (90°) units:
 *  - Geared face (all 6 on standard Gear Cube; R, L, F, B on Extreme/Ultimate):
 *      legal turns are even integers (±2, ±4, ±6, ...).
 *      One half-turn (+2 = 180° CW seen from outside):
 *        • Outer face layer rotates 180° CW (-180° RH about outward face normal).
 *        • Parallel middle slice (4 centres + 4 edge bases) rotates 90° CW (-90° RH about face normal).
 *        • Each geared edge cog in that middle slice rolls against the 20-tooth corner rings by 5 teeth:
 *          +300° CCW seen from outside (= +5/6 revolution = -60° mod 360°), i.e., `spin = (spin + 5) % 6`.
 *      Note: +2 (`R2`) and -2 (`R2'`) are DISTINCT moves (inverses of each other)!
 *      Full cycle order of one 180° step is lcm(2, 4, 6) = 12 half-turns (= 24 quarter-turns).
 *  - Free face (U and D on Gear Cube Extreme / Ultimate):
 *      legal turns are any non-zero integer (±1, ±2, ...).
 *      The outer layer rotates rigidly by `amount × 90° CW`; the non-geared E-slice does not move.
 */

export const QUARTER_RAD = Math.PI / 2;

/**
 * Continuous cog spin per 180° CW geared face turn (radians, right-handed about the edge's outward radial axis):
 * +300° = +5π/3 radians (5 teeth of the 6-tooth edge cog meshing with 5 teeth of the 20-tooth corner ring!).
 */
export const GEAR_SPIN_PER_HALF_RAD = (5 * Math.PI) / 3;

/** Discrete cog spin delta (mod 6, in 60° steps RH about outward radial axis) per 180° CW geared face turn. */
export const GEAR_SPIN_STEP_MOD6 = 5;

/** Middle-slice speed ratio relative to the outer geared face (180° face -> 90° middle slice). */
export const SLICE_RATIO = 0.5;

/**
 * Exact CUBE_GROUP element representing a 180° flip of the UF prototype edge around its own
 * outward radial axis (0, 1, 1)/√2: maps (x, y, z) -> (-x, z, y).
 */
export const EDGE_RADIAL_FLIP_ORI: number = CUBE_GROUP.indexOf([-1, 0, 0, 0, 0, 1, 0, 1, 0]);

/** Exact 6 discrete cog spin rotation matrices in the UF prototype's own world frame (about (0,1,1)/√2). */
export const EDGE_SPIN_MATS: readonly Mat3[] = (() => {
  const mats: Mat3[] = [];
  const fT: Mat3 = [
    UF_FRAME[0], UF_FRAME[3], UF_FRAME[6],
    UF_FRAME[1], UF_FRAME[4], UF_FRAME[7],
    UF_FRAME[2], UF_FRAME[5], UF_FRAME[8],
  ];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rz: Mat3 = [c, -s, 0, s, c, 0, 0, 0, 1];
    mats.push(mat3Mul(mat3Mul(UF_FRAME, rz), fT));
  }
  return mats;
})();

export interface Gear3Move {
  readonly face: Face;
  /** Signed quarter-turns (+1 = 90° CW, +2 = 180° CW, -2 = 180° CCW, +4 = 360° CW, ...). */
  readonly amount: number;
}

/** Rotation index in CUBE_GROUP for a single step: outer layer & middle slice. */
export function gearedHalfStep(face: Face, dir: 1 | -1): {
  outerRot: number;
  sliceRot: number;
  spinDelta: number;
} {
  const q = FACE_QUARTER_ROT[face];
  return {
    outerRot: q.half,
    sliceRot: dir > 0 ? q.cw : q.ccw,
    spinDelta: dir > 0 ? GEAR_SPIN_STEP_MOD6 : (6 - GEAR_SPIN_STEP_MOD6) % 6,
  };
}

export function freeQuarterStep(face: Face, dir: 1 | -1): number {
  const q = FACE_QUARTER_ROT[face];
  return dir > 0 ? q.cw : q.ccw;
}

export function isMoveGeared(face: Face, axisGeared: Readonly<Record<'X' | 'Y' | 'Z', boolean>>): boolean {
  return axisGeared[FACE_AXIS[face]];
}
