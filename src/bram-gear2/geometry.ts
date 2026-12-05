/**
 * Exact 3D geometry tables for Bram & Oskar Gear 2×2 (Original 20:7) and Gear 2×2 Plus (20:6 + sliders):
 *   - 8 standard 2×2 corners (4 on U, 4 on D)
 *   - 8 equatorial gear slots around Y:
 *       * Original (`20:7`): evenly spaced every 45° at azimuths (2k - 1) * 22.5°
 *       * Plus (`20:6`): alternating 54°/36° pairs shifting between Even belt phase (±27°, ±63°, ...)
 *         and Odd belt phase (±18°, ±72°, ...) on every 90° U/D turn!
 *   - Exact dihedral symmetry group D4 preserving the horizontal equatorial gear belt.
 */

import { type Mat3, type Vec3, mat3Mul, mat3Vec } from '../puzzle/vec';
import { BRAM_SPECS, type BramVariant } from './config';

export type Face = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';
export const FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'L', 'R'];

export const FACE_NORMAL: Readonly<Record<Face, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  L: [-1, 0, 0],
  R: [1, 0, 0],
};

/** Exact 90° proper rotation matrices about X, Y, Z. */
export const MAT_I: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const MAT_RY_CW: Mat3 = [0, 0, -1, 0, 1, 0, 1, 0, 0]; // -90° around +Y (U CW)
export const MAT_RY_CCW: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0]; // +90° around +Y (D CW)
export const MAT_RY_180: Mat3 = [-1, 0, 0, 0, 1, 0, 0, 0, -1];
export const MAT_RX_180: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, -1];
export const MAT_RZ_180: Mat3 = [-1, 0, 0, 0, -1, 0, 0, 0, 1];

export interface CornerSlot {
  readonly id: number;
  readonly name: string;
  readonly signs: readonly [1 | -1, 1 | -1, 1 | -1];
  /** Proper rotation mapping the prototype corner UFR (+1,+1,+1) to this corner while preserving Y-axis! */
  readonly homeOri: Mat3;
  /** Solved faces [Y-face, Z-face, X-face] matching the prototype UFR's (U, F, R) sticker indices. */
  readonly faces: readonly [Face, Face, Face];
}

// Prototype corner sits at UFR (+1, +1, +1) with stickers on [U(+Y), F(+Z), R(+X)].
// Every corner homeOri maps (0,1,0) to (0, ±1, 0) so the equatorial 20-tooth gear rack ALWAYS faces y = 0!
export const CORNER_SLOTS: readonly CornerSlot[] = [
  { id: 0, name: 'UFR', signs: [1, 1, 1], homeOri: MAT_I, faces: ['U', 'F', 'R'] },
  { id: 1, name: 'UFL', signs: [-1, 1, 1], homeOri: MAT_RY_CW, faces: ['U', 'L', 'F'] },
  { id: 2, name: 'UBL', signs: [-1, 1, -1], homeOri: MAT_RY_180, faces: ['U', 'B', 'L'] },
  { id: 3, name: 'UBR', signs: [1, 1, -1], homeOri: MAT_RY_CCW, faces: ['U', 'R', 'B'] },
  // D-layer corners: rotated 180° around X from U-layer so equatorial gear teeth face UP toward y = 0!
  { id: 4, name: 'DBR', signs: [1, -1, -1], homeOri: MAT_RX_180, faces: ['D', 'B', 'R'] },
  { id: 5, name: 'DBL', signs: [-1, -1, -1], homeOri: mat3Mul(MAT_RY_CCW, MAT_RX_180), faces: ['D', 'L', 'B'] },
  { id: 6, name: 'DFL', signs: [-1, -1, 1], homeOri: mat3Mul(MAT_RY_180, MAT_RX_180), faces: ['D', 'F', 'L'] },
  { id: 7, name: 'DFR', signs: [1, -1, 1], homeOri: mat3Mul(MAT_RY_CW, MAT_RX_180), faces: ['D', 'R', 'F'] },
];

export interface GearSlot {
  readonly id: number;
  readonly name: string;
  /** Nominal uniform azimuth (2k - 1) * π/8 (exact axle azimuth on Original). */
  readonly azimuth: number;
  /** Nominal outward radial unit vector (sin φ, 0, cos φ). */
  readonly axle: Vec3;
  /** Nominal tangent vector in +φ (CCW around +Y) direction: (cos φ, 0, -sin φ). */
  readonly tangent: Vec3;
  /** Primary cube face this equatorial slot sits on. */
  readonly face: 'F' | 'R' | 'B' | 'L';
  /** Even (0,2,4,6: left side of face) vs odd (1,3,5,7: right side of face). */
  readonly odd: boolean;
}

const GEAR_META: readonly { name: string; face: 'F' | 'R' | 'B' | 'L' }[] = [
  { name: 'FL', face: 'F' },
  { name: 'FR', face: 'F' },
  { name: 'RF', face: 'R' },
  { name: 'RB', face: 'R' },
  { name: 'BR', face: 'B' },
  { name: 'BL', face: 'B' },
  { name: 'LB', face: 'L' },
  { name: 'LF', face: 'L' },
];

export const GEAR_SLOTS: readonly GearSlot[] = GEAR_META.map((m, k) => {
  const azimuth = ((2 * k - 1) * Math.PI) / 8;
  const s = Math.sin(azimuth);
  const c = Math.cos(azimuth);
  return {
    id: k,
    name: m.name,
    azimuth,
    axle: [s, 0, c],
    tangent: [c, 0, -s],
    face: m.face,
    odd: (k & 1) === 1,
  };
});

/**
 * Exact physical azimuth (rad around +Y from +Z toward +X) of equatorial slot `slotId`
 * in belt phase `beltPhase` (0 = Even/solved, 1 = Odd after an odd number of U/D quarter turns).
 *
 *   - Original (20:7): uniform (2k - 1) * 22.5° regardless of beltPhase.
 *   - Plus (20:6):
 *       beltPhase 0 -> [-27°, +27°, +63°, +117°, +153°, -153°, -117°, -63°]
 *       beltPhase 1 -> [-18°, +18°, +72°, +108°, +162°, -162°, -108°, -72°]
 */
export function gearSlotAzimuth(variant: BramVariant, slotId: number, beltPhase: 0 | 1): number {
  const slot = GEAR_SLOTS[slotId]!;
  const shift = BRAM_SPECS[variant].evenAzimuthShift;
  if (shift === 0) return slot.azimuth;
  const sign = (slot.odd ? -1 : 1) * (beltPhase === 0 ? 1 : -1);
  return slot.azimuth + sign * shift;
}

/** Check if corner slot `id` lies on face `face`. */
export function cornerOnFace(slotId: number, face: Face): boolean {
  const [sx, sy, sz] = CORNER_SLOTS[slotId]!.signs;
  switch (face) {
    case 'U': return sy > 0;
    case 'D': return sy < 0;
    case 'F': return sz > 0;
    case 'B': return sz < 0;
    case 'R': return sx > 0;
    case 'L': return sx < 0;
  }
}

/** Check if equatorial gear slot `id` lies on a side face (R, L, F, B). */
export function gearOnSideFace(slotId: number, face: 'R' | 'L' | 'F' | 'B'): boolean {
  const [ax, , az] = GEAR_SLOTS[slotId]!.axle;
  switch (face) {
    case 'R': return ax > 0;
    case 'L': return ax < 0;
    case 'F': return az > 0;
    case 'B': return az < 0;
  }
}

/** Find corner slot index by sign vector (±1, ±1, ±1). */
export function findCornerSlot(v: Vec3): number {
  const sx = v[0] > 0 ? 1 : -1;
  const sy = v[1] > 0 ? 1 : -1;
  const sz = v[2] > 0 ? 1 : -1;
  return CORNER_SLOTS.findIndex((c) => c.signs[0] === sx && c.signs[1] === sy && c.signs[2] === sz);
}

/** Find equatorial gear slot index closest to a transformed unit axle vector. */
export function findGearSlot(axle: Vec3): number {
  let best = 0;
  let bestDot = -2;
  for (let i = 0; i < 8; i++) {
    const a = GEAR_SLOTS[i]!.axle;
    const d = a[0] * axle[0] + a[1] * axle[1] + a[2] * axle[2];
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  }
  return best;
}

/** Exact dihedral D4 symmetries preserving the horizontal equator y = 0. */
export const D4_SYMMETRIES: readonly { readonly mat: Mat3; readonly ySteps: number; readonly flipped: boolean }[] = [
  { mat: MAT_I, ySteps: 0, flipped: false },
  { mat: MAT_RY_CW, ySteps: 1, flipped: false },
  { mat: MAT_RY_180, ySteps: 2, flipped: false },
  { mat: MAT_RY_CCW, ySteps: 3, flipped: false },
  { mat: MAT_RX_180, ySteps: 0, flipped: true },
  { mat: mat3Mul(MAT_RY_CW, MAT_RX_180), ySteps: 1, flipped: true },
  { mat: mat3Mul(MAT_RY_180, MAT_RX_180), ySteps: 2, flipped: true },
  { mat: mat3Mul(MAT_RY_CCW, MAT_RX_180), ySteps: 3, flipped: true },
];

export function verifyHomeOris(): void {
  for (const c of CORNER_SLOTS) {
    const p = mat3Vec(c.homeOri, [1, 1, 1]);
    if (Math.round(p[0]) !== c.signs[0] || Math.round(p[1]) !== c.signs[1] || Math.round(p[2]) !== c.signs[2]) {
      throw new Error(`Invalid corner homeOri for ${c.name}`);
    }
  }
}
