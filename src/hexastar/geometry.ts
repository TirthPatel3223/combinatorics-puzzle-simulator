import { type Plane, halfSpace } from '../puzzle/planes';
import type { Vec3 } from '../puzzle/vec';
import { APOTHEM, CUT_B, OUTER_FACES, type OuterFace, STORED_TILT_RAD, TILT_RAD, Z_HALF } from './config';

/**
 * Galaxy Hexastar Prism axis system (face-turning hexagonal dipyramid, tan(tilt) = 1/2):
 *
 *  - 12 tilted halves `B1`..`B12`: normals tilted +atan(1/2) (B1..B6) or -atan(1/2) (B7..B12),
 *    pointing at the six side-face centres (azimuth 30, 90, ... degrees). Moving region is
 *    `n . x > +CUT_B` (the smaller half of the split).
 *  - 6 middle slices `M1`..`M6`: the narrow star-band `-CUT_B < n_k . x < +CUT_B` bracketed by
 *    antipodal halves `B_k` and `B_{opp(k)}` (`M1` between `B1` and `B10`, etc.).
 *
 * There are NO vertical-axis U/E/D turns: the 12 corner pieces are solid and span continuously
 * across the side faces, preventing top/bottom face rotation in the solved prism state.
 */
export type HalfId = `B${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}`;
export type SliceId = `M${1 | 2 | 3 | 4 | 5 | 6}`;
export type AxisId = HalfId | SliceId;

export const HALF_ORDER: readonly HalfId[] = Array.from({ length: 12 }, (_, i) => `B${i + 1}` as HalfId);
export const SLICE_ORDER: readonly SliceId[] = Array.from({ length: 6 }, (_, i) => `M${i + 1}` as SliceId);
export const AXIS_ORDER: readonly AxisId[] = [...SLICE_ORDER, ...HALF_ORDER];

export interface AxisInfo {
  readonly id: AxisId;
  readonly kind: 'half' | 'slice';
  /** Unit rotation axis, pointing out of the moving part (for M_k, matches B_k). */
  readonly normal: Vec3;
  /** Moving region is { x : normal . x > lo } (and, for a middle slice, < hi). */
  readonly lo: number;
  readonly hi: number;
  /** Antipodal half id (opposite normal) for halves; the upper half for slices. */
  readonly pairHalfA: HalfId;
  readonly pairHalfB: HalfId;
  readonly azimuthDeg: number;
  readonly up: boolean;
}

const rad = (d: number): number => (d * Math.PI) / 180;

function tiltedAt(azimuthDeg: number, tiltRad: number, up: boolean): Vec3 {
  const a = rad(azimuthDeg);
  return [Math.cos(tiltRad) * Math.cos(a), Math.cos(tiltRad) * Math.sin(a), (up ? 1 : -1) * Math.sin(tiltRad)];
}

/** Antipodal half of a 0-based half index (B1 <-> B10, B2 <-> B11, ..., B6 <-> B9). */
export function antipodalHalfId(id: HalfId): HalfId {
  const idx = Number(id.slice(1)) - 1;
  const opp = idx < 6 ? 6 + ((idx + 3) % 6) : (idx - 6 + 3) % 6;
  return `B${opp + 1}` as HalfId;
}

function build(): Record<AxisId, AxisInfo> {
  const out = {} as Record<AxisId, AxisInfo>;
  HALF_ORDER.forEach((id, i) => {
    const up = i < 6;
    const az = 30 + 60 * (i % 6);
    const n = tiltedAt(az, TILT_RAD, up);
    const opp = antipodalHalfId(id);
    out[id] = {
      id,
      kind: 'half',
      normal: n,
      lo: CUT_B,
      hi: Infinity,
      pairHalfA: id,
      pairHalfB: opp,
      azimuthDeg: az,
      up,
    };
  });
  SLICE_ORDER.forEach((id, i) => {
    const halfA = `B${i + 1}` as HalfId;
    const halfB = antipodalHalfId(halfA);
    const az = 30 + 60 * i;
    const n = tiltedAt(az, TILT_RAD, true);
    out[id] = {
      id,
      kind: 'slice',
      normal: n,
      lo: -CUT_B,
      hi: CUT_B,
      pairHalfA: halfA,
      pairHalfB: halfB,
      azimuthDeg: az,
      up: true,
    };
  });
  return out;
}

export const AXES: Readonly<Record<AxisId, AxisInfo>> = build();

export function axisNormal(id: AxisId): Vec3 {
  return AXES[id].normal;
}

export function isSliceId(id: AxisId): id is SliceId {
  return id.startsWith('M');
}

export function isHalfId(id: AxisId): id is HalfId {
  return id.startsWith('B');
}

/** The solid prism: six side planes and the two end planes (outward normals). */
export const SIDE_AZIMUTHS = [30, 90, 150, 210, 270, 330] as const;

export function outerFacePlane(face: OuterFace): Plane {
  if (face === 'top') return halfSpace([0, 0, 1], Z_HALF);
  if (face === 'bottom') return halfSpace([0, 0, -1], Z_HALF);
  const az = rad(Number(face.slice(1)));
  return halfSpace([Math.cos(az), Math.sin(az), 0], APOTHEM);
}

export const PRISM_BOUNDS: readonly Plane[] = OUTER_FACES.map(outerFacePlane);

/** Outer face whose plane has this normal (within tolerance), or null. */
export function outerFaceOf(n: Vec3): OuterFace | null {
  for (const f of OUTER_FACES) {
    const p = outerFacePlane(f).n;
    if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > 0.9999) return f;
  }
  return null;
}

/** The 12 primary dipyramid cut planes `n . x <= CUT_B` (cap side is the complement). */
export function cutPlanes(): Plane[] {
  return HALF_ORDER.map((id) => {
    const a = AXES[id];
    return halfSpace(a.normal, a.lo);
  });
}

/**
 * The 4 stored-cut planes (tilt +-atan(2), offset CUT_B) that intersect side face `az` horizontally
 * at z = +-0.3548 and z = +-0.5113. These are the exact images of primary B planes under a single
 * +-104.48 deg turn.
 */
export function storedPlanesForSide(azimuthDeg: number): Plane[] {
  const oppAz = (azimuthDeg + 180) % 360;
  return [
    halfSpace(tiltedAt(azimuthDeg, STORED_TILT_RAD, true), CUT_B),
    halfSpace(tiltedAt(azimuthDeg, STORED_TILT_RAD, false), CUT_B),
    halfSpace(tiltedAt(oppAz, STORED_TILT_RAD, true), CUT_B),
    halfSpace(tiltedAt(oppAz, STORED_TILT_RAD, false), CUT_B),
  ];
}

export { CUT_B };

/**
 * Fundamental dipyramid jumbling angle: alpha = arccos(-1/4) (~104.4775 deg).
 * All canonical alignment stops from solved are exact integer multiples of alpha mod 360 deg:
 *  - STOP_STORED  = 2*pi - 3*alpha (~46.5675 deg): aligns stored cuts on slices M1..M6 (unlocks 4 halves)
 *  - STOP_PRIMARY = alpha          (~104.4775 deg): primary dipyramid alignment (unlocks 8 halves on B, 10 on M)
 *  - STOP_WIDE    = 2*pi - 2*alpha (~151.0450 deg): secondary alignment (unlocks 4 halves on B, 6 on M)
 */
export const ALPHA_RAD = Math.acos(-0.25);
export const STOP_STORED_RAD = 2 * Math.PI - 3 * ALPHA_RAD;
export const STOP_PRIMARY_RAD = ALPHA_RAD;
export const STOP_WIDE_RAD = 2 * Math.PI - 2 * ALPHA_RAD;

/** Canonical positive stop angles from solved (radians), ascending: 46.57, 104.48, 151.05 deg. */
export const CANONICAL_STOPS: readonly number[] = [STOP_STORED_RAD, STOP_PRIMARY_RAD, STOP_WIDE_RAD];
