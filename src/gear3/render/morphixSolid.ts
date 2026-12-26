import { type Vec3, add, dot, normalize, scale, sub } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import type { Chart, DirLoop } from './ballSketch';
import { Builder, capTriangles, insets, outwards } from './ballSolid';

/**
 * Radial prisms with a free-form top: everything inside an outline of directions, from a floor sphere up to the pillow
 * surface of the Gear Mastermorphix, with a rolled top edge. As in `ballSolid.ts` no boolean touches a visible surface,
 * so all edges are smooth and all normals exact.
 */

export interface PillowSpec {
  /** Four spherical caps of radius `cap` whose middles lie at distance 1, blended with exponent `blend` ... */
  readonly cap: number;
  readonly blend: number;
  /** ... times exp(c0 u + c1 f + c2 u² + c3 f u + c4 f²), u = 1 at the tips and 0 at the face middles, f = 1 at the edge middles. */
  readonly c: readonly [number, number, number, number, number];
  /** Model units per unit of the fit (1 model unit = 30 mm). */
  readonly scale: number;
}

const S3 = 1 / Math.sqrt(3);
/** Middles of the four coloured faces: UFL, DFR, UBR, DBL. */
export const TETRA_FACES: readonly Vec3[] = [
  [-S3, S3, S3],
  [S3, -S3, S3],
  [S3, S3, -S3],
  [-S3, -S3, -S3],
];

/** Distance from the centre to the pillow surface in the direction `d` (a unit vector). */
export function pillowRadius(d: Vec3, k: PillowSpec): number {
  const off = k.cap - 1;
  let sum = 0;
  for (const n of TETRA_FACES) {
    const c = dot(d, n);
    sum += (Math.sqrt(Math.max(off * off * (c * c - 1) + k.cap * k.cap, 1e-9)) - off * c) ** -k.blend;
  }
  const u = (Math.sqrt(27) * d[0] * d[1] * d[2] + 1) / 2;
  const f = 1.5 * (d[0] ** 4 + d[1] ** 4 + d[2] ** 4 - 1 / 3);
  const [c0, c1, c2, c3, c4] = k.c;
  return k.scale * sum ** (-1 / k.blend) * Math.exp(c0 * u + c1 * f + c2 * u * u + c3 * f * u + c4 * f * f);
}

/** Outward unit normal of the pillow surface in the direction `d`. */
export function pillowNormal(d: Vec3, k: PillowSpec): Vec3 {
  // The surface is |x| = r(x / |x|): its normal is d - grad r / r, with the gradient taken along the sphere.
  const h = 1e-4;
  const r = pillowRadius(d, k);
  const g = [0, 1, 2].map((i) => {
    const e: Vec3 = [i === 0 ? h : 0, i === 1 ? h : 0, i === 2 ? h : 0];
    return (pillowRadius(normalize(add(d, e)), k) - pillowRadius(normalize(sub(d, e)), k)) / (2 * h);
  }) as unknown as Vec3;
  return normalize(sub(d, scale(g, 1 / r)));
}

export interface PillowPrismSpec {
  /** Radius of the floor sphere, or how far the floor lies below the pillow surface (stickers). */
  readonly floor?: number;
  readonly depth?: number;
  /** How far the top stands above (+) the pillow surface. */
  readonly lift: number;
  /** Radius of the rolled top edge. */
  readonly round: number;
  /** Facets across the rolled edge. */
  readonly steps: number;
}

/** The solid, and how many of its first indices are walls and floor (the rest is the rolled edge and the top). */
export interface PillowPrism {
  readonly mesh: BodyData;
  readonly wallIndices: number;
}

export function pillowPrism(loop: DirLoop, k: PillowSpec, spec: PillowPrismSpec): PillowPrism {
  const { lift, round, steps } = spec;
  const { dirs } = loop;
  const b = new Builder();
  const out = outwards(dirs);
  const inset = insets(loop, k.scale, round);
  const top = (d: Vec3): number => pillowRadius(d, k) + lift;
  const low = (d: Vec3): number => spec.floor ?? pillowRadius(d, k) - (spec.depth ?? 0);

  const foot = dirs.map((d, i) => b.vertex(scale(d, low(d)), out[i]));
  const shoulder = dirs.map((d, i) => b.vertex(scale(d, top(d) - round), out[i]));
  b.strip(foot, shoulder);
  const floor = capTriangles(dirs, 0.16);
  const under = [...dirs, ...floor.extra].map((d) => b.vertex(scale(d, low(d)), scale(d, -1)));
  for (const [p, q, s] of floor.tris) b.idx.push(under[p], under[s], under[q]);
  const wallIndices = b.idx.length;

  // Rolled edge: equal steps of the normal from sideways to the normal of the pillow.
  let prev = shoulder;
  let ring: Vec3[] = [...dirs];
  for (let j = 1; j <= steps; j++) {
    const a = (j / steps) * (Math.PI / 2);
    const [side, up] = j === steps ? [0, 1] : [Math.cos(a), Math.sin(a)];
    const ids: number[] = [];
    ring = dirs.map((d, i) => {
      const w = inset[i];
      const l = Math.hypot(w * side, round * up);
      const dir = normalize(sub(d, scale(out[i], (w - (w * w * side) / l) / top(d))));
      const r = top(dir) - round + (round * round * up) / l;
      ids.push(b.vertex(scale(dir, r), normalize(add(scale(out[i], side), scale(pillowNormal(dir, k), up)))));
      return dir;
    });
    b.strip(prev, ids);
    prev = ids;
  }
  const cap = capTriangles(ring, 0.05);
  const ids = [...prev, ...cap.extra.map((d) => b.vertex(scale(d, top(d)), pillowNormal(d, k)))];
  for (const [p, q, s] of cap.tris) b.idx.push(ids[p], ids[q], ids[s]);
  return { mesh: b.data(), wallIndices };
}

/**
 * An outline that was grown outwards crosses itself in every inner corner that is tighter than the growth. Cut those
 * little loops off and round the sharp corner that is left with a fillet that reaches `fillet` along both sides.
 */
export function trimLoops(chart: Chart, loop: DirLoop, fillet: number): DirLoop {
  type P = readonly [number, number, number]; // chart x, y, convex radius
  const { ex, ey, n } = chart;
  let pts = loop.dirs.map((d, i): P => {
    const w = dot(d, n);
    return [dot(d, ex) / w, dot(d, ey) / w, loop.convexRadius[i]];
  });
  const cross = (a: P, b: P, c: P, d: P): P | null => {
    const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
    const det = ux * vy - uy * vx;
    if (Math.abs(det) < 1e-14) return null;
    const s = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / det;
    const t = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / det;
    return s >= 0 && s < 1 && t >= 0 && t < 1 ? [a[0] + s * ux, a[1] + s * uy, Infinity] : null;
  };
  for (let i = 0, tries = 0; i < pts.length && tries < 4000; i++, tries++) {
    const m = pts.length;
    for (let k = Math.min(40, m - 2); k >= 2; k--) {
      const hit = cross(pts[i], pts[(i + 1) % m], pts[(i + k) % m], pts[(i + k + 1) % m]);
      if (!hit) continue;
      // Start the list at the corner: [corner, what follows the loop ..., what comes before it].
      const rest = Array.from({ length: m - k }, (_, j) => pts[(i + k + 1 + j) % m]);
      const walk = (list: readonly P[]): { at: P; skip: number } => {
        let left = fillet;
        let from: P = hit;
        for (let j = 0; j < list.length; j++) {
          const l = Math.hypot(list[j][0] - from[0], list[j][1] - from[1]);
          if (l > left) return { at: [from[0] + ((list[j][0] - from[0]) * left) / l, from[1] + ((list[j][1] - from[1]) * left) / l, Infinity], skip: j };
          left -= l;
          from = list[j];
        }
        throw new Error('outline is all loop');
      };
      const after = walk(rest);
      const before = walk([...rest].reverse());
      const arc = Array.from({ length: 7 }, (_, j): P => {
        const s = j / 6;
        const [a, b, c] = [(1 - s) ** 2, 2 * s * (1 - s), s * s];
        return [a * before.at[0] + b * hit[0] + c * after.at[0], a * before.at[1] + b * hit[1] + c * after.at[1], Infinity];
      });
      pts = [...rest.slice(after.skip, rest.length - before.skip), ...arc];
      i = -1;
      break;
    }
  }
  return {
    dirs: pts.map(([x, y]) => normalize(add(add(scale(ex, x), scale(ey, y)), n))),
    convexRadius: pts.map((p) => p[2]),
  };
}
