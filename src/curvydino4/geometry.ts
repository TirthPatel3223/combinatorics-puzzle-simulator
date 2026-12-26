/**
 * The 20 turning axes, two cut spheres and the moves of the AJ 4x4 Curvy Dinominx.
 *
 * The solid is the dodecahedron of src/megaminx/geometry.ts (U on top, F in front). Each corner is an axis with
 * two layers: the outer one, inside the small sphere, and the inner one, the shell between the small and
 * the large sphere. The outer layers of neighbouring corners only touch; a large sphere reaches into the
 * layers of the three corners next to it and no others.
 *
 * Corners are lettered in four rings of five from top to bottom, each ring starting at the front (right of
 * the front in the rings that have no corner there) and running anticlockwise seen from above.
 */

import { FACES, GROUP, adjacent, groupIndex } from '../megaminx/geometry';
import { type Vec3, add, axisAngleMat3, dot, mat3Vec, normalize, scale } from '../puzzle/vec';
import { CENTER_DIST, INNER_RADIUS, OUTER_RADIUS } from './config';

export { GROUP, MUL } from '../megaminx/geometry';
export const GROUP_SIZE = GROUP.length;
export const FACE_NORMAL: readonly Vec3[] = FACES.map((f) => f.n);
export const FACE_NAMES: readonly string[] = FACES.map((f) => f.name);
export const FACE_COUNT = FACE_NORMAL.length;

interface Corner {
  readonly faces: readonly [number, number, number];
  readonly dir: Vec3;
}

const CORNERS: readonly Corner[] = (() => {
  const out: Corner[] = [];
  for (let a = 0; a < 12; a++) {
    for (let b = a + 1; b < 12; b++) {
      for (let c = b + 1; c < 12; c++) {
        if (!adjacent(a, b) || !adjacent(b, c) || !adjacent(a, c)) continue;
        out.push({ faces: [a, b, c], dir: normalize(add(add(FACE_NORMAL[a], FACE_NORMAL[b]), FACE_NORMAL[c])) });
      }
    }
  }
  const azimuth = (v: Vec3) => {
    const a = Math.atan2(v[0], v[2]);
    return a < -1e-6 ? a + 2 * Math.PI : a;
  };
  return out.sort((p, q) => (Math.abs(p.dir[1] - q.dir[1]) > 1e-6 ? q.dir[1] - p.dir[1] : azimuth(p.dir) - azimuth(q.dir)));
})();

/** Unit vectors from the centre to the corners. */
export const AXES: readonly Vec3[] = CORNERS.map((c) => c.dir);
export const AXIS_COUNT = AXES.length; // 20
export const AXIS_NAMES: readonly string[] = AXES.map((_, i) => String.fromCharCode(65 + i));
/** The three faces meeting at each corner. */
export const AXIS_FACES: readonly (readonly [number, number, number])[] = CORNERS.map((c) => c.faces);
/** The 3 corners joined to each corner by an edge (41.81° away). */
export const EDGE_NEIGHBOURS: readonly (readonly number[])[] = AXES.map((a) =>
  AXES.flatMap((b, j) => (Math.abs(dot(a, b) - Math.sqrt(5) / 3) < 1e-9 ? [j] : [])),
);
export const CUT_CENTERS: readonly Vec3[] = AXES.map((a) => scale(a, CENTER_DIST));

export const nearestAxis = (p: Vec3): number => AXES.reduce((best, a, i) => (dot(a, p) > dot(AXES[best], p) ? i : best), 0);

/** Which layer of a corner holds a point: 2 the outer one, 1 the inner one, 0 neither. */
export function levelOf(p: Vec3, axis: number): 0 | 1 | 2 {
  const c = CUT_CENTERS[axis];
  const d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
  return d < OUTER_RADIUS ? 2 : d < INNER_RADIUS ? 1 : 0;
}

/** AXIS_SPOT[g * 20 + a]: the corner that corner a is carried to by group element g. */
export const AXIS_SPOT: Int8Array = Int8Array.from(GROUP.flatMap((m) => AXES.map((a) => nearestAxis(mat3Vec(m, a)))));
/** FACE_SPOT[g * 12 + f]: the face that face f is carried to. */
export const FACE_SPOT: Int8Array = Int8Array.from(
  GROUP.flatMap((m) =>
    FACE_NORMAL.map((f) => {
      const n = mat3Vec(m, f);
      return FACE_NORMAL.findIndex((q) => dot(q, n) > 0.99);
    }),
  ),
);

// ---------------------------------------------------------------- moves

/** The outer layer alone, the inner layer alone, or both together. */
export type Layer = 'outer' | 'inner' | 'both';
export const LAYERS: readonly Layer[] = ['outer', 'inner', 'both'];

export interface Move {
  readonly axis: number;
  readonly layer: Layer;
  /** 1 = a third of a turn clockwise seen from outside the corner, -1 = anticlockwise. */
  readonly k: 1 | -1;
}

export const invertMove = (m: Move): Move => ({ ...m, k: m.k === 1 ? -1 : 1 });
/** Right-handed angle about the corner's axis that the carried pieces turn by. */
export const moveAngle = (m: Move): number => (-m.k * 2 * Math.PI) / 3;

const TURN = AXES.map((a) => [1, -1].map((k) => groupIndex(axisAngleMat3(a, (-k * 2 * Math.PI) / 3))));
/** Group element applied to the pieces a move carries. */
export const moveElement = (m: Move): number => TURN[m.axis][m.k === 1 ? 0 : 1];
/** Does the move carry a piece at this level of its corner? */
export const carries = (layer: Layer, level: 0 | 1 | 2): boolean =>
  level === 2 ? layer !== 'inner' : level === 1 ? layer !== 'outer' : false;
