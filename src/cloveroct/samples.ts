/**
 * Surface and edge samples of every piece shape of the VeryPuzzle Clover Octahedron Fragmentation, used to
 * test pieces against the cuts (straddling, membership) and against the solid.
 *
 * The points lie exactly on the piece's borders: its cut cones, its faces, the core ball, and the curves
 * where two of those meet.
 */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { APEX, CONE_ANGLE, CORE_RADIUS, SAMPLE_SPACING } from './config';
import { FACE_DIST, FACE_NORMAL, VERTICES, bodyValue, coneDistance } from './geometry';
import { type PieceShape, SHAPES } from './pieces';

export interface ShapeSamples {
  /** Packed x,y,z triples in canonical shape space. */
  readonly pts: Float64Array;
  readonly count: number;
  readonly center: Vec3;
  readonly radius: number;
}

const ON = 1e-9;
/** No point of the solid is further along a cone than this. */
const REACH = 1.2;

function basis(a: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, a));
  return [u, cross(a, u)];
}

/** Real roots of a t² + b t + c. */
function roots(a: number, b: number, c: number): number[] {
  if (Math.abs(a) < 1e-12) return Math.abs(b) < 1e-12 ? [] : [-c / b];
  const d = b * b - 4 * a * c;
  return d < 0 ? [] : [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)];
}

/** Where the line o + t d meets the cone about an axis (both halves; the caller checks). */
function meetCone(o: Vec3, d: Vec3, axis: Vec3): number[] {
  const q = sub(o, scale(axis, APEX));
  const k = Math.cos(CONE_ANGLE) ** 2;
  const da = dot(d, axis);
  const qa = dot(q, axis);
  return roots(da * da - k * dot(d, d), 2 * (da * qa - k * dot(d, q)), qa * qa - k * dot(q, q));
}

export function sampleShape(s: PieceShape, spacing = SAMPLE_SPACING): ShapeSamples {
  const cuts = [...s.inside.map((axis) => ({ axis, inside: true })), ...s.outside.map((axis) => ({ axis, inside: false }))];
  const out: number[] = [];
  const keep = (p: Vec3): void => {
    if (bodyValue(p) > 1 + ON || dot(p, p) < CORE_RADIUS ** 2 - ON) return;
    if (s.ownOctant && Math.min(p[0], p[1], p[2]) < 0) return;
    for (const c of cuts) {
      const d = coneDistance(p, c.axis);
      if (c.inside ? d > ON : d < -ON) return;
    }
    out.push(p[0], p[1], p[2]);
  };

  const lines: { o: Vec3; d: Vec3 }[] = [];
  for (const { axis } of cuts) {
    // The cone line by line: points along each line, and where the line meets every other surface.
    const [u, w] = basis(axis);
    const tip = scale(axis, APEX);
    const n = Math.ceil((2 * Math.PI * 0.6) / (spacing / 3));
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * i) / n;
      const around = add(scale(u, Math.cos(t)), scale(w, Math.sin(t)));
      const d = add(scale(axis, Math.cos(CONE_ANGLE)), scale(around, Math.sin(CONE_ANGLE)));
      lines.push({ o: tip, d });
      if (i % 3 === 0) for (let r = 0.25; r < REACH; r += spacing) keep(add(tip, scale(d, r)));
    }
  }
  s.faces.forEach((f, i) => {
    // The ridges between two of the piece's faces.
    for (const g of s.faces.slice(i + 1)) {
      const ends = VERTICES.filter((v) => dot(v, FACE_NORMAL[f]) > 0 && dot(v, FACE_NORMAL[g]) > 0);
      if (ends.length !== 2) continue;
      const d = normalize(sub(ends[1], ends[0]));
      lines.push({ o: ends[0], d });
      for (let r = 0; r <= Math.SQRT2; r += spacing / 3) keep(add(ends[0], scale(d, r)));
    }
    // The faces.
    const [u, w] = basis(FACE_NORMAL[f]);
    for (let a = -0.9; a < 0.9; a += spacing) {
      for (let b = -0.9; b < 0.9; b += spacing) keep(add(scale(FACE_NORMAL[f], FACE_DIST), add(scale(u, a), scale(w, b))));
    }
  });
  for (const { o, d } of lines) {
    const hits = cuts.flatMap(({ axis }) => meetCone(o, d, axis));
    for (const f of s.faces) {
      const k = dot(d, FACE_NORMAL[f]);
      if (Math.abs(k) > 1e-9) hits.push((FACE_DIST - dot(o, FACE_NORMAL[f])) / k);
    }
    hits.push(...roots(1, 2 * dot(o, d), dot(o, o) - CORE_RADIUS ** 2));
    for (const t of hits) if (t > 0 && t < Math.SQRT2 + ON) keep(add(o, scale(d, t)));
  }
  // The core ball.
  const rings = Math.ceil((Math.PI * CORE_RADIUS) / spacing);
  for (let i = 0; i <= rings; i++) {
    const a = (Math.PI * i) / rings;
    const n = Math.max(1, Math.ceil((2 * Math.PI * CORE_RADIUS * Math.sin(a)) / spacing));
    for (let j = 0; j < n; j++) {
      const t = (2 * Math.PI * (j + 0.618 * i)) / n;
      keep([CORE_RADIUS * Math.sin(a) * Math.cos(t), CORE_RADIUS * Math.sin(a) * Math.sin(t), CORE_RADIUS * Math.cos(a)]);
    }
  }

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
