/**
 * Exact surface & edge samples for every piece shape of the LanLan Sunflower Cube,
 * used by analytic straddler detection against each cut sphere |p - center| = radius.
 */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { CORE_RADIUS, SAMPLE_SPACING } from './config';
import { CUT_SPHERES, FACE_NORMAL } from './geometry';
import { type PieceShape, SHAPES } from './pieces';

export interface ShapeSamples {
  /** Packed x,y,z triples in canonical shape space. */
  readonly pts: Float64Array;
  readonly count: number;
  readonly center: Vec3;
  readonly radius: number;
}

const ON = 1e-9;

type Surface =
  | { readonly kind: 'ball'; readonly center: Vec3; readonly radius: number; readonly inside: boolean }
  | { readonly kind: 'face'; readonly normal: Vec3 };

function surfacesOf(s: PieceShape): Surface[] {
  return [
    ...s.inside.map(
      (k): Surface => ({
        kind: 'ball',
        center: CUT_SPHERES[k].center,
        radius: CUT_SPHERES[k].radius,
        inside: true,
      }),
    ),
    ...s.outside.map(
      (k): Surface => ({
        kind: 'ball',
        center: CUT_SPHERES[k].center,
        radius: CUT_SPHERES[k].radius,
        inside: false,
      }),
    ),
    { kind: 'ball', center: [0, 0, 0], radius: CORE_RADIUS, inside: false },
    ...s.faces.map((f): Surface => ({ kind: 'face', normal: FACE_NORMAL[f] })),
  ];
}

function basis(a: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, a));
  return [u, cross(a, u)];
}

/** Exact intersection circle of two surfaces (sphere-sphere or sphere-plane), if any. */
function circleOf(a: Surface, b: Surface): { c: Vec3; n: Vec3; r: number } | null {
  if (a.kind === 'ball' && b.kind === 'ball') {
    const dv = sub(b.center, a.center);
    const d = Math.hypot(dv[0], dv[1], dv[2]);
    if (d < 1e-9 || d >= a.radius + b.radius || d <= Math.abs(a.radius - b.radius)) return null;
    const x = (d * d + a.radius * a.radius - b.radius * b.radius) / (2 * d);
    const r2 = a.radius * a.radius - x * x;
    if (r2 <= 0) return null;
    const n = scale(dv, 1 / d);
    return { c: add(a.center, scale(n, x)), n, r: Math.sqrt(r2) };
  }
  const ball = a.kind === 'ball' ? a : b.kind === 'ball' ? b : null;
  const face = a.kind === 'face' ? a : b.kind === 'face' ? b : null;
  if (!ball || !face) return null;
  const h = dot(ball.center, face.normal) - 1;
  const r2 = ball.radius * ball.radius - h * h;
  if (r2 <= 0) return null;
  return { c: sub(ball.center, scale(face.normal, h)), n: face.normal, r: Math.sqrt(r2) };
}

export function sampleShape(s: PieceShape, spacing = SAMPLE_SPACING): ShapeSamples {
  const surfaces = surfacesOf(s);
  const out: number[] = [];
  const keep = (x: number, y: number, z: number): void => {
    if (Math.abs(x) > 1 + ON || Math.abs(y) > 1 + ON || Math.abs(z) > 1 + ON) return;
    // Skip tiny disconnected corner slivers on center-core near (±1, ±1, ±1)
    if (s.inside.length === 0 && Math.abs(x) + Math.abs(y) + Math.abs(z) > 2.75) return;
    for (const f of surfaces) {
      if (f.kind !== 'ball') continue;
      const d = Math.hypot(x - f.center[0], y - f.center[1], z - f.center[2]) - f.radius;
      if (f.inside ? d > ON : d < -ON) return;
    }
    out.push(x, y, z);
  };

  for (const f of surfaces) {
    if (f.kind === 'face') {
      const [u, w] = basis(f.normal);
      const n = Math.ceil(2 / spacing);
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n; j++) {
          const p = -1 + (2 * i) / n;
          const q = -1 + (2 * j) / n;
          keep(
            f.normal[0] + p * u[0] + q * w[0],
            f.normal[1] + p * u[1] + q * w[1],
            f.normal[2] + p * u[2] + q * w[2],
          );
        }
      }
    } else {
      const clen = Math.hypot(f.center[0], f.center[1], f.center[2]);
      const a: Vec3 = clen > 1e-6 ? scale(f.center, -1 / clen) : [0, 0, 1];
      const [u, w] = basis(a);
      const rings = Math.max(8, Math.ceil((Math.PI * f.radius) / spacing));
      for (let i = 0; i <= rings; i++) {
        const theta = (Math.PI * i) / rings;
        const radius = f.radius * Math.sin(theta);
        const along = f.radius * Math.cos(theta);
        const n = Math.max(1, Math.ceil((2 * Math.PI * radius) / spacing));
        for (let j = 0; j < n; j++) {
          const t = (2 * Math.PI * (j + 0.618 * i)) / n;
          const cu = radius * Math.cos(t);
          const sw = radius * Math.sin(t);
          keep(
            f.center[0] + along * a[0] + cu * u[0] + sw * w[0],
            f.center[1] + along * a[1] + cu * u[1] + sw * w[1],
            f.center[2] + along * a[2] + cu * u[2] + sw * w[2],
          );
        }
      }
    }
  }

  for (let i = 0; i < surfaces.length; i++) {
    for (let j = i + 1; j < surfaces.length; j++) {
      const c = circleOf(surfaces[i], surfaces[j]);
      if (!c) continue;
      const [u, w] = basis(c.n);
      const n = Math.max(12, Math.ceil((4 * Math.PI * c.r) / spacing));
      for (let k = 0; k < n; k++) {
        const t = (2 * Math.PI * k) / n;
        const cu = c.r * Math.cos(t);
        const sw = c.r * Math.sin(t);
        keep(c.c[0] + cu * u[0] + sw * w[0], c.c[1] + cu * u[1] + sw * w[1], c.c[2] + cu * u[2] + sw * w[2]);
      }
    }
  }

  const count = out.length / 3;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < out.length; i += 3) {
    cx += out[i];
    cy += out[i + 1];
    cz += out[i + 2];
  }
  const center: Vec3 = count > 0 ? [cx / count, cy / count, cz / count] : [0, 0, 0];
  let maxR2 = 0;
  for (let i = 0; i < out.length; i += 3) {
    const dx = out[i] - center[0];
    const dy = out[i + 1] - center[1];
    const dz = out[i + 2] - center[2];
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 > maxR2) maxR2 = r2;
  }

  return {
    pts: new Float64Array(out),
    count,
    center,
    radius: Math.sqrt(maxR2),
  };
}

export const SHAPE_SAMPLES: readonly ShapeSamples[] = SHAPES.map((s) => sampleShape(s));
