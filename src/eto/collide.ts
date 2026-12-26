import type { Mat3, Vec3 } from '../puzzle/vec';
import type { EtoPiece } from './pieces';

/** A piece somewhere in space: its corners, and the directions a collision test has to look along. */
export interface Placed {
  readonly centre: Vec3;
  readonly radius: number;
  readonly verts: Float64Array;
  readonly normals: readonly Vec3[];
  readonly edges: readonly Vec3[];
}

const turn = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

export function place(p: EtoPiece, m: Mat3): Placed {
  const verts = new Float64Array(p.atom.vertices.length * 3);
  p.atom.vertices.forEach((v, i) => verts.set(turn(m, v), 3 * i));
  return { centre: turn(m, p.centroid), radius: p.radius, verts, normals: p.atom.faces.map((f) => turn(m, f.plane.n)), edges: p.edgeDirs.map((e) => turn(m, e)) };
}

/** The same piece after another turn about the centre. */
export function movePlaced(p: Placed, m: Mat3): Placed {
  const verts = new Float64Array(p.verts.length);
  for (let i = 0; i < verts.length; i += 3) {
    const [x, y, z] = [p.verts[i], p.verts[i + 1], p.verts[i + 2]];
    verts[i] = m[0] * x + m[1] * y + m[2] * z;
    verts[i + 1] = m[3] * x + m[4] * y + m[5] * z;
    verts[i + 2] = m[6] * x + m[7] * y + m[8] * z;
  }
  return { centre: turn(m, p.centre), radius: p.radius, verts, normals: p.normals.map((n) => turn(m, n)), edges: p.edges.map((e) => turn(m, e)) };
}

/** The ring a piece stays in while it turns about an axis: heights along it and distances from it. */
export interface Band {
  readonly bottom: number;
  readonly top: number;
  readonly near: number;
  readonly far: number;
}
export function bandOf(p: Placed, n: Vec3): Band {
  let bottom = Infinity;
  let top = -Infinity;
  let far = 0;
  const from = (x: number, y: number, z: number, h: number) => Math.sqrt(Math.max(0, x * x + y * y + z * z - h * h));
  for (let i = 0; i < p.verts.length; i += 3) {
    const [x, y, z] = [p.verts[i], p.verts[i + 1], p.verts[i + 2]];
    const h = x * n[0] + y * n[1] + z * n[2];
    bottom = Math.min(bottom, h);
    top = Math.max(top, h);
    far = Math.max(far, from(x, y, z, h));
  }
  const [x, y, z] = p.centre;
  return { bottom, top, near: Math.max(0, from(x, y, z, x * n[0] + y * n[1] + z * n[2]) - p.radius), far };
}

/** How far the two overlap when seen along a direction: they are apart if this is negative for any. */
function overlap(a: Float64Array, b: Float64Array, x: number, y: number, z: number): number {
  let a0 = Infinity;
  let a1 = -Infinity;
  for (let i = 0; i < a.length; i += 3) {
    const s = a[i] * x + a[i + 1] * y + a[i + 2] * z;
    if (s < a0) a0 = s;
    if (s > a1) a1 = s;
  }
  let b0 = Infinity;
  let b1 = -Infinity;
  for (let i = 0; i < b.length; i += 3) {
    const s = b[i] * x + b[i + 1] * y + b[i + 2] * z;
    if (s < b0) b0 = s;
    if (s > b1) b1 = s;
  }
  return Math.min(a1 - b0, b1 - a0);
}

/** What the last test of a pair found: the direction that showed them apart, and how far apart at least. */
export interface Apart {
  axis: number;
  gap: number;
}

/**
 * Do two convex pieces stay out of each other, or sink in by no more than `tol`? (Separating axes: exact for
 * convex solids.) `memo.axis` is tried first: from one step of a turn to the next the answer is usually the same.
 */
export function separated(a: Placed, b: Placed, tol: number, memo: Apart): boolean {
  const [x, y, z] = [a.centre[0] - b.centre[0], a.centre[1] - b.centre[1], a.centre[2] - b.centre[2]];
  const spheres = Math.sqrt(x * x + y * y + z * z) - a.radius - b.radius;
  if (spheres > -tol) {
    memo.gap = spheres;
    return true;
  }
  const na = a.normals.length;
  const nb = na + b.normals.length;
  const all = nb + a.edges.length * b.edges.length;
  const apart = (k: number): boolean => {
    let depth: number;
    if (k < nb) {
      const n = k < na ? a.normals[k] : b.normals[k - na];
      depth = overlap(a.verts, b.verts, n[0], n[1], n[2]);
    } else {
      const e = a.edges[Math.floor((k - nb) / b.edges.length)];
      const f = b.edges[(k - nb) % b.edges.length];
      const cx = e[1] * f[2] - e[2] * f[1];
      const cy = e[2] * f[0] - e[0] * f[2];
      const cz = e[0] * f[1] - e[1] * f[0];
      const l = Math.sqrt(cx * cx + cy * cy + cz * cz);
      if (l < 1e-6) return false;
      depth = overlap(a.verts, b.verts, cx / l, cy / l, cz / l);
    }
    if (depth > tol) return false;
    memo.axis = k;
    memo.gap = -depth;
    return true;
  };
  if (apart(memo.axis)) return true;
  for (let k = 0; k < all; k++) if (apart(k)) return true;
  return false;
}
