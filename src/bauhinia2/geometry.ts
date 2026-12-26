/**
 * The 20 turning axes and cut spheres of the AJ Bauhinia Dodecahedron II.
 *
 * The solid is the dodecahedron n·x <= 1 of src/megaminx/geometry.ts (U on top, F in front). Each of its
 * corners is an axis, and turning it moves everything inside a sphere centred on that axis, a "cap". A
 * cap reaches just past the three nearest corners and past the centres of its three faces.
 *
 * Corners are lettered in four rings of five from top to bottom, each ring starting at the front (right of
 * the front in the rings that have no corner there) and running anticlockwise seen from above.
 */

import { FACES, GROUP, adjacent } from '../megaminx/geometry';
import { type Mat3, type Vec3, add, dot, normalize, scale } from '../puzzle/vec';
import { CENTER_DIST } from './config';

export const FACE_NORMAL: readonly Vec3[] = FACES.map((f) => f.n);
export const FACE_NAMES: readonly string[] = FACES.map((f) => f.name);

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

/** Cosine between corners joined by an edge (41.81°) and between corners two apart on a face (70.53°). */
export const EDGE_COS = Math.sqrt(5) / 3;
export const FACE_COS = 1 / 3;

const near = (c: number) => AXES.map((a) => AXES.flatMap((b, j) => (Math.abs(dot(a, b) - c) < 1e-9 ? [j] : [])));
/** The 3 corners joined to each corner by an edge. */
export const EDGE_NEIGHBOURS: readonly (readonly number[])[] = near(EDGE_COS);
/** The 6 corners two apart from each corner on one of its faces. */
export const FACE_NEIGHBOURS: readonly (readonly number[])[] = near(FACE_COS);
/** The 9 caps overlapping each cap. */
export const NEIGHBOURS: readonly (readonly number[])[] = AXES.map((_, i) => [...EDGE_NEIGHBOURS[i], ...FACE_NEIGHBOURS[i]]);

export const CUT_CENTERS: readonly Vec3[] = AXES.map((a) => scale(a, CENTER_DIST));

/** The 60 rotations of the dodecahedron. */
export const DODECA_ROTATIONS: readonly Mat3[] = GROUP;

/** Largest n·p over the faces: at most 1 inside the solid. */
export function bodyValue(p: Vec3): number {
  let worst = -Infinity;
  for (const n of FACE_NORMAL) worst = Math.max(worst, n[0] * p[0] + n[1] * p[1] + n[2] * p[2]);
  return worst;
}
