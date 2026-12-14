import { type Plane, halfSpace } from '../puzzle/planes';
import type { Vec3 } from '../puzzle/vec';
import { APOTHEM, CUT_B, LAYER_Z, OUTER_FACES, type OuterFace, TILT_DEG, Z_HALF } from './config';

/**
 * Every turn is "the part of the puzzle beyond a plane, rotated about that plane's normal".
 *
 *  - Layers `U` (z > 0.3), `D` (z < -0.3) and the middle slice `E` turn about the vertical axis; the cuts
 *    repeat every 60 degrees, so these always line up.
 *  - Halves `B1`..`B12`: normals tilted 30 degrees above (B1..B6) or below (B7..B12) the horizontal,
 *    pointing at the six side-face centres (azimuth 30, 90, ... degrees); the plane is only 0.07 from the
 *    centre, so it splits the puzzle into a bigger and a smaller half.
 *
 * No angle realigns a tilted half (checked in tools/hexastar/stops.py), so the puzzle is jumbling-only.
 */
export type LayerId = 'U' | 'E' | 'D';
export type HalfId = `B${number}`;
export type AxisId = LayerId | HalfId;

export const LAYER_ORDER: readonly LayerId[] = ['U', 'E', 'D'];
export const HALF_ORDER: readonly HalfId[] = Array.from({ length: 12 }, (_, i) => `B${i + 1}` as HalfId);
export const AXIS_ORDER: readonly AxisId[] = [...LAYER_ORDER, ...HALF_ORDER];

export interface AxisInfo {
  readonly id: AxisId;
  readonly kind: 'layer' | 'half';
  /** Unit rotation axis, pointing out of the moving part. */
  readonly normal: Vec3;
  /** Moving region is { x : normal . x > lo } (and, for the middle slice, < hi). */
  readonly lo: number;
  readonly hi: number;
  /** Where the part's handle sits (for picking and labels). */
  readonly handle: Vec3;
  readonly azimuthDeg: number;
  readonly up: boolean;
}

const rad = (d: number): number => (d * Math.PI) / 180;

function tilted(azimuthDeg: number, up: boolean): Vec3 {
  const t = rad(TILT_DEG);
  const a = rad(azimuthDeg);
  return [Math.cos(t) * Math.cos(a), Math.cos(t) * Math.sin(a), (up ? 1 : -1) * Math.sin(t)];
}

function build(): Record<AxisId, AxisInfo> {
  const out = {} as Record<AxisId, AxisInfo>;
  out.U = { id: 'U', kind: 'layer', normal: [0, 0, 1], lo: LAYER_Z, hi: Infinity, handle: [0, 0, Z_HALF], azimuthDeg: 0, up: true };
  out.D = { id: 'D', kind: 'layer', normal: [0, 0, -1], lo: LAYER_Z, hi: Infinity, handle: [0, 0, -Z_HALF], azimuthDeg: 0, up: false };
  out.E = { id: 'E', kind: 'layer', normal: [0, 0, 1], lo: -LAYER_Z, hi: LAYER_Z, handle: [APOTHEM, 0, 0], azimuthDeg: 0, up: true };
  HALF_ORDER.forEach((id, i) => {
    const up = i < 6;
    const az = 30 + 60 * (i % 6);
    const n = tilted(az, up);
    out[id] = { id, kind: 'half', normal: n, lo: CUT_B, hi: Infinity, handle: n, azimuthDeg: az, up };
  });
  return out;
}

export const AXES: Readonly<Record<AxisId, AxisInfo>> = build();

export function axisNormal(id: AxisId): Vec3 {
  return AXES[id].normal;
}

export function isLayerId(id: AxisId): id is LayerId {
  return id === 'U' || id === 'E' || id === 'D';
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

/** Every cut plane as a half-space n . x <= d (the cap side is the complement). */
export function cutPlanes(): Plane[] {
  const planes: Plane[] = [];
  for (const id of HALF_ORDER) {
    const a = AXES[id];
    planes.push(halfSpace(a.normal, a.lo));
  }
  planes.push(halfSpace([0, 0, 1], LAYER_Z), halfSpace([0, 0, -1], LAYER_Z));
  return planes;
}

export { CUT_B };

/**
 * Jumbling stops of a half. Turning a half about its axis `a` carries another cut normal `u` onto a third
 * one `v` exactly when `a . u = a . v`; the angle is the signed angle between their projections
 * perpendicular to `a`. For every half axis the set is {98.21, 147.80, 180} degrees and the negatives
 * (the up and down tilts, and all six azimuths, are images of each other under the prism's symmetry).
 * At these stops the turned part's cut lands on another axis's cut, so a third axis can unlock.
 */
function computeHalfStops(): readonly number[] {
  const a = AXES.B1.normal;
  const normals: Vec3[] = [...HALF_ORDER.map((h) => AXES[h].normal), [0, 0, 1], [0, 0, -1]];
  const found: number[] = [];
  const dotp = (p: Vec3, q: Vec3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const perp = (p: Vec3): Vec3 => {
    const k = dotp(a, p);
    return [p[0] - k * a[0], p[1] - k * a[1], p[2] - k * a[2]];
  };
  for (const u of normals) {
    for (const v of normals) {
      if (u === v || Math.abs(dotp(a, u) - dotp(a, v)) > 1e-9) continue;
      const up = perp(u);
      const vp = perp(v);
      if (Math.hypot(up[0], up[1], up[2]) < 1e-6) continue;
      const cx: Vec3 = [up[1] * vp[2] - up[2] * vp[1], up[2] * vp[0] - up[0] * vp[2], up[0] * vp[1] - up[1] * vp[0]];
      const th = Math.atan2(dotp(a, cx), dotp(up, vp));
      const pos = Math.abs(th);
      if (pos > 1e-6 && !found.some((f) => Math.abs(f - pos) < 1e-6)) found.push(pos);
    }
  }
  return found.sort((x, y) => x - y);
}

/** Positive stop angles of a half (radians), ascending: about 98.21, 147.80 and 180 degrees. */
export const HALF_STOPS: readonly number[] = computeHalfStops();
