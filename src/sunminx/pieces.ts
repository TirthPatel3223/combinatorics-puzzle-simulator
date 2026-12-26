/**
 * The pieces. Eleven distinct shapes, each given by one point inside it (tools/sunminx/seeds.py);
 * the 60 rotations of the dodecahedron carry that point into every copy. 302 pieces carry 372
 * stickers; 210 more are hidden plastic under the surface.
 */

import { GROUP } from '../megaminx/geometry';
import { type Mat3, type Vec3, dot, mat3Vec } from '../puzzle/vec';
import { FACES, inSolid, signature } from './geometry';

export type PieceKind = 'centre' | 'sliver' | 'kite' | 'edge' | 'corner' | 'hidden';

export interface Shape {
  readonly name: string;
  readonly kind: PieceKind;
  /** A point inside the canonical copy. */
  readonly seed: Vec3;
  /** Faces its stickers lie on, in the canonical copy. */
  readonly faces: readonly number[];
  /** How many copies there are. */
  readonly count: number;
}

const U = 0;
const L = 5;
const BR = 3;
const BL = 4;

export const SHAPES: readonly Shape[] = [
  { name: 'centre', kind: 'centre', seed: [-0.125, 0.8, -0.025], faces: [U], count: 12 },
  { name: 'kite-a', kind: 'kite', seed: [-0.1625, 0.9375, -0.4], faces: [U], count: 60 },
  { name: 'kite-b', kind: 'kite', seed: [0.1625, 0.9375, -0.4], faces: [U], count: 60 },
  { name: 'sliver-deep', kind: 'sliver', seed: [0, 0.6875, -0.4125], faces: [U], count: 60 },
  { name: 'sliver-shallow', kind: 'sliver', seed: [0, 0.7875, 0.3875], faces: [U], count: 60 },
  { name: 'edge', kind: 'edge', seed: [-0.5375, 0.9, 0.175], faces: [U, L], count: 30 },
  { name: 'corner', kind: 'corner', seed: [0, 0.85, -0.65], faces: [U, BR, BL], count: 20 },
  { name: 'wedge', kind: 'hidden', seed: [0, 0.3375, -0.825], faces: [], count: 60 },
  { name: 'spur', kind: 'hidden', seed: [-0.25, 0, -0.75], faces: [], count: 30 },
  { name: 'chip-a', kind: 'hidden', seed: [-0.475, -0.4, -0.55], faces: [], count: 60 },
  { name: 'chip-b', kind: 'hidden', seed: [0.475, 0.4, 0.55], faces: [], count: 60 },
];

export interface Piece {
  readonly shape: number;
  /** The rotation (an element of the dodecahedron's group) from the canonical copy to home. */
  readonly home: Mat3;
  /** Home face of each sticker, in the order of the shape's faces: also its colour. */
  readonly colors: readonly number[];
}

const faceOfNormal = (n: Vec3): number => {
  let best = 0;
  for (let f = 1; f < FACES.length; f++) if (dot(FACES[f].n, n) > dot(FACES[best].n, n)) best = f;
  return best;
};

export const PIECES: readonly Piece[] = SHAPES.flatMap((shape, s) => {
  const seen = new Set<string>();
  const out: Piece[] = [];
  for (const g of GROUP) {
    const key = signature(mat3Vec(g, shape.seed));
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ shape: s, home: g, colors: shape.faces.map((f) => faceOfNormal(mat3Vec(g, FACES[f].n))) });
  }
  if (out.length !== shape.count) throw new Error(`${shape.name}: ${out.length} copies, expected ${shape.count}`);
  return out;
});

export const PIECE_COUNT = PIECES.filter((p) => SHAPES[p.shape].kind !== 'hidden').length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);

// ---------------------------------------------------------------- sample points

/** Spacing of the flood fill that finds a shape's boundary. */
const STEP = 0.016;

export interface ShapeSamples {
  /** x, y, z of points just inside the shape's boundary. */
  readonly points: Float64Array;
  /** A ball holding all of them. */
  readonly centre: Vec3;
  readonly radius: number;
}

/** Flood the shape from its seed and keep a point just inside every place the boundary is crossed. */
function sample(shape: Shape): ShapeSamples {
  const key = signature(shape.seed);
  const at = (i: number, j: number, k: number): Vec3 => [
    shape.seed[0] + i * STEP,
    shape.seed[1] + j * STEP,
    shape.seed[2] + k * STEP,
  ];
  const belongs = (p: Vec3) => inSolid(p) && signature(p) === key;
  const code = (i: number, j: number, k: number) => ((i + 512) * 1024 + j + 512) * 1024 + k + 512;
  const seen = new Set([code(0, 0, 0)]);
  const queue: [number, number, number][] = [[0, 0, 0]];
  const out: number[] = [];
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  while (queue.length) {
    const [i, j, k] = queue.pop()!;
    const p = at(i, j, k);
    for (const [di, dj, dk] of DIRS) {
      const c = code(i + di, j + dj, k + dk);
      if (seen.has(c)) continue;
      const q = at(i + di, j + dj, k + dk);
      if (belongs(q)) {
        seen.add(c);
        queue.push([i + di, j + dj, k + dk]);
        continue;
      }
      // bisect to the boundary, keeping the inner end
      let lo = 0;
      let hi = 1;
      for (let n = 0; n < 5; n++) {
        const t = (lo + hi) / 2;
        if (belongs([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t])) lo = t;
        else hi = t;
      }
      out.push(p[0] + (q[0] - p[0]) * lo, p[1] + (q[1] - p[1]) * lo, p[2] + (q[2] - p[2]) * lo);
    }
  }
  const n = out.length / 3;
  const centre: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < out.length; i++) centre[i % 3] += out[i] / n;
  let radius = 0;
  for (let i = 0; i < out.length; i += 3) {
    radius = Math.max(radius, Math.hypot(out[i] - centre[0], out[i + 1] - centre[1], out[i + 2] - centre[2]));
  }
  return { points: Float64Array.from(out), centre, radius };
}

let cache: readonly ShapeSamples[] | null = null;
/** Built on first use (a fraction of a second), so importing this module stays cheap. */
export const shapeSamples = (): readonly ShapeSamples[] => (cache ??= SHAPES.map(sample));
