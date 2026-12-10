/**
 * Pieces and stickers of the LanLan Master Clover Cube.
 *
 * Five canonical shapes under the 24 cube rotations give the 96 moving pieces and 120 stickers
 * (20 per face):
 *   - 12 tips        (2 stickers: the big triangles; they only ever flip)
 *   - 12 inner edges (no stickers: the hidden second layer under each tip)
 *   - 24 + 24 petals (1 sticker each; the two kinds are mirror images)
 *   - 24 centres     (2 stickers on one face: a corner square and a diamond, joined underneath)
 *
 * There are no corner pieces: the deep cuts pass (almost exactly) through the cube corners.
 */

import { type Mat3, type Vec3, dot, length, mat3Vec, sub } from '../puzzle/vec';
import {
  AXES,
  AXIS_NAMES,
  type AxisName,
  CUBE_ROTATIONS,
  FACE_NAMES,
  FACE_NORMAL,
  type Layer,
  NEIGHBOURS,
  cutAxis,
  cutIndex,
  cutLayer,
} from './geometry';

export interface PieceShape {
  readonly name: string;
  /** Cut indices whose sphere contains the piece. */
  readonly inside: readonly number[];
  /** Cut indices whose sphere the piece lies outside. */
  readonly outside: readonly number[];
  /** Faces carrying stickers (indices into FACE_NAMES). */
  readonly faces: readonly number[];
}

export interface PiecePlacement {
  readonly shape: number;
  readonly orientation: Mat3;
  readonly center: Vec3;
  readonly colors: readonly number[];
}

const axis = (n: AxisName): number => AXIS_NAMES.indexOf(n);
const small = (n: AxisName): number => cutIndex(axis(n), 0);
const big = (n: AxisName): number => cutIndex(axis(n), 1);

/** Deep spheres of every neighbour of the owning edges, except the owners themselves. */
function neighbourCuts(owners: readonly AxisName[]): number[] {
  const own = owners.map(axis);
  const out = new Set<number>();
  for (const a of own) {
    for (const j of NEIGHBOURS[a]) if (!own.includes(j)) out.add(cutIndex(j, 1));
  }
  return [...out].sort((p, q) => p - q);
}

const FRONT = 0;
const UP = 2;

export const SHAPES: readonly PieceShape[] = [
  { name: 'tip', inside: [small('UF')], outside: neighbourCuts(['UF']), faces: [UP, FRONT] },
  { name: 'inner-edge', inside: [big('UF')], outside: [small('UF'), ...neighbourCuts(['UF'])], faces: [] },
  {
    name: 'petal-r',
    inside: [small('UF'), big('FR')],
    outside: [small('FR'), ...neighbourCuts(['UF', 'FR'])],
    faces: [FRONT],
  },
  {
    name: 'petal-l',
    inside: [small('UF'), big('FL')],
    outside: [small('FL'), ...neighbourCuts(['UF', 'FL'])],
    faces: [FRONT],
  },
  {
    name: 'centre',
    inside: [big('UF'), big('FR')],
    outside: [small('UF'), small('FR'), ...neighbourCuts(['UF', 'FR'])],
    faces: [FRONT],
  },
];

/** A point inside each canonical shape. */
export const SEED_POINTS: readonly Vec3[] = [
  [0, 0.85, 0.85], // tip (on its own half-turn axis, so a flip maps it onto itself)
  [0, 0.4, 0.4], // inner edge (hidden, also on the axis)
  [0.37, 0.57, 0.97], // petal on F, between UF and FR (UF's side of the diagonal)
  [-0.37, 0.57, 0.97], // its mirror image between UF and FL
  [0.2, 0.2, 0.96], // centre diamond on F towards the UFR corner
];

export function faceOfNormal(n: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let f = 0; f < 6; f++) {
    const d = dot(n, FACE_NORMAL[f]);
    if (d > bestDot) {
      bestDot = d;
      best = f;
    }
  }
  return best;
}

export function faceNameOfNormal(n: Vec3): (typeof FACE_NAMES)[number] {
  return FACE_NAMES[faceOfNormal(n)];
}

function buildPlacements(): PiecePlacement[] {
  const out: PiecePlacement[] = [];
  for (let shape = 0; shape < SHAPES.length; shape++) {
    const s = SHAPES[shape];
    const seed = SEED_POINTS[shape];
    const seen: Vec3[] = [];
    for (const g of CUBE_ROTATIONS) {
      const p = mat3Vec(g, seed);
      if (seen.some((q) => length(sub(p, q)) < 1e-4)) continue;
      seen.push(p);
      out.push({
        shape,
        orientation: g,
        center: p,
        colors: s.faces.map((f) => faceOfNormal(mat3Vec(g, FACE_NORMAL[f]))),
      });
    }
  }
  return out;
}

export const PIECES: readonly PiecePlacement[] = buildPlacements();
export const PIECE_COUNT = PIECES.length; // 96

/** The cut spheres bounding each shape, as (axis direction, layer), for finding where cuts realign. */
export const SHAPE_CUTS: readonly (readonly { readonly axis: Vec3; readonly layer: Layer }[])[] =
  SHAPES.map((s) =>
    [...s.inside, ...s.outside].map((k) => ({ axis: AXES[cutAxis(k)], layer: cutLayer(k) })),
  );
