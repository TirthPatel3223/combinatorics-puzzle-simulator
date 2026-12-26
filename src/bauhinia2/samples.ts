/**
 * Surface and edge samples of every piece shape of the AJ Bauhinia Dodecahedron II, used to test pieces
 * against the caps (straddling, membership), against the solid, and for clearances.
 *
 * The points lie exactly on the piece's borders: its cut spheres, its faces, the core ball, and the
 * curves where two of those meet.
 */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { CORE_RADIUS, CUT_RADIUS, SAMPLE_SPACING } from './config';
import { CUT_CENTERS, FACE_NORMAL, bodyValue } from './geometry';
import { type PieceShape, SHAPES } from './pieces';

export interface ShapeSamples {
  /** Packed x,y,z triples in canonical shape space. */
  readonly pts: Float64Array;
  readonly count: number;
  readonly center: Vec3;
  readonly radius: number;
}

const ON = 1e-9;

interface Ball {
  readonly center: Vec3;
  readonly radius: number;
  readonly inside: boolean;
}
interface Circle {
  readonly c: Vec3;
  readonly n: Vec3;
  readonly r: number;
}

function basis(a: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, a));
  return [u, cross(a, u)];
}

/** Where two spheres meet. */
function meet(a: Ball, b: Ball): Circle | null {
  const dv = sub(b.center, a.center);
  const d = Math.hypot(dv[0], dv[1], dv[2]);
  if (d < 1e-9 || d >= a.radius + b.radius || d <= Math.abs(a.radius - b.radius)) return null;
  const x = (d * d + a.radius ** 2 - b.radius ** 2) / (2 * d);
  const n = scale(dv, 1 / d);
  return { c: add(a.center, scale(n, x)), n, r: Math.sqrt(a.radius ** 2 - x * x) };
}

/** Where a sphere meets the plane n·x = 1. */
function onFace(b: Ball, n: Vec3): Circle | null {
  const h = 1 - dot(b.center, n);
  if (Math.abs(h) >= b.radius) return null;
  return { c: add(b.center, scale(n, h)), n, r: Math.sqrt(b.radius ** 2 - h * h) };
}

export function sampleShape(s: PieceShape, spacing = SAMPLE_SPACING): ShapeSamples {
  const balls: Ball[] = [
    ...s.inside.map((k): Ball => ({ center: CUT_CENTERS[k], radius: CUT_RADIUS, inside: true })),
    ...s.outside.map((k): Ball => ({ center: CUT_CENTERS[k], radius: CUT_RADIUS, inside: false })),
    { center: [0, 0, 0], radius: CORE_RADIUS, inside: false },
  ];
  const out: number[] = [];
  const keep = (p: Vec3): void => {
    if (bodyValue(p) > 1 + ON) return;
    for (const f of balls) {
      const d = Math.hypot(p[0] - f.center[0], p[1] - f.center[1], p[2] - f.center[2]) - f.radius;
      if (f.inside ? d > ON : d < -ON) return;
    }
    out.push(p[0], p[1], p[2]);
  };
  const ring = (c: Circle, step: number, phase = 0) => {
    const [u, w] = basis(c.n);
    const n = Math.max(1, Math.ceil((2 * Math.PI * c.r) / step));
    for (let k = 0; k < n; k++) {
      const t = (2 * Math.PI * (k + phase)) / n;
      keep(add(c.c, add(scale(u, c.r * Math.cos(t)), scale(w, c.r * Math.sin(t)))));
    }
  };

  // The spheres and the faces, ring by ring.
  for (const b of balls) {
    const rings = Math.ceil((Math.PI * b.radius) / spacing);
    for (let i = 0; i <= rings; i++) {
      const theta = (Math.PI * i) / rings;
      ring({ c: add(b.center, [0, 0, b.radius * Math.cos(theta)]), n: [0, 0, 1], r: b.radius * Math.sin(theta) }, spacing, 0.618 * i);
    }
  }
  for (const f of s.faces) {
    for (let r = 0; r < 0.8; r += spacing) ring({ c: FACE_NORMAL[f], n: FACE_NORMAL[f], r }, spacing, 0.618 * (r / spacing));
  }
  // The curves between them.
  const fine = spacing / 3;
  balls.forEach((a, i) => {
    balls.slice(i + 1).forEach((b) => {
      const c = meet(a, b);
      if (c) ring(c, fine);
    });
    for (const f of s.faces) {
      const c = onFace(a, FACE_NORMAL[f]);
      if (c) ring(c, fine);
    }
  });
  // The ridges between two of the piece's faces.
  s.faces.forEach((f, i) => {
    for (const g of s.faces.slice(i + 1)) {
      const [m, n] = [FACE_NORMAL[f], FACE_NORMAL[g]];
      const mid = scale(add(m, n), 1 / (1 + dot(m, n)));
      const along = normalize(cross(m, n));
      for (let t = -0.5; t <= 0.5; t += fine) keep(add(mid, scale(along, t)));
    }
  });

  const count = out.length / 3;
  if (!count) throw new Error(`No samples on the ${s.name}`);
  let center: Vec3 = [0, 0, 0];
  for (let i = 0; i < out.length; i += 3) center = add(center, [out[i] / count, out[i + 1] / count, out[i + 2] / count]);
  let radius = 0;
  for (let i = 0; i < out.length; i += 3) {
    radius = Math.max(radius, Math.hypot(out[i] - center[0], out[i + 1] - center[1], out[i + 2] - center[2]));
  }
  return { pts: new Float64Array(out), count, center, radius };
}

export const SHAPE_SAMPLES: readonly ShapeSamples[] = SHAPES.map((s) => sampleShape(s));
