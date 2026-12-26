/**
 * The dodecahedron's twelve layer balls, and the 36° copies of them that cut each layer.
 *
 * Turning face f carries everything inside its ball. A layer turned 36° must still be cut cleanly by
 * the neighbouring layers, so inside ball f the solid is also cut by the five neighbours' balls
 * turned 36° about f's axis (the "phantom" balls).
 */

import { FACES, FACE_COUNT, adjacent } from '../megaminx/geometry';
import { type Vec3, axisAngleMat3, dot, mat3Vec, scale } from '../puzzle/vec';
import { CUT_DEPTH, CUT_DISTANCE } from './config';

export { FACES, FACE_COUNT, FACE_NAMES, faceIndex } from '../megaminx/geometry';

/** Inradius of a face of the unit-inradius dodecahedron. */
export const FACE_APOTHEM = (Math.sqrt(5) - 1) / 2;

/**
 * Radius of every layer ball: its trace on a neighbouring face passes CUT_DEPTH face inradii from
 * that face's centre.
 */
export const BALL_RADIUS = Math.hypot(
  CUT_DISTANCE * (2 / Math.sqrt(5)) - CUT_DEPTH * FACE_APOTHEM,
  CUT_DISTANCE / Math.sqrt(5) - 1,
);

export const BALL_CENTRES: readonly Vec3[] = FACES.map((f) => scale(f.n, CUT_DISTANCE));

export const NEIGHBOURS: readonly (readonly number[])[] = FACES.map((_, f) =>
  FACES.map((__, g) => g).filter((g) => adjacent(f, g)),
);

/** PHANTOM_CENTRES[f]: the neighbours' ball centres turned 36° about face f. */
export const PHANTOM_CENTRES: readonly (readonly Vec3[])[] = FACES.map((f, i) =>
  NEIGHBOURS[i].map((g) => mat3Vec(axisAngleMat3(f.n, Math.PI / 5), BALL_CENTRES[g])),
);

const R2 = BALL_RADIUS * BALL_RADIUS;

const inside = (p: Vec3, c: Vec3): boolean => {
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  const z = p[2] - c[2];
  return x * x + y * y + z * z < R2;
};

/** Which balls hold a point. Points with equal signatures (and connected) are one piece. */
export function signature(p: Vec3): string {
  let out = '';
  for (let f = 0; f < FACE_COUNT; f++) {
    if (!inside(p, BALL_CENTRES[f])) {
      out += '.';
      continue;
    }
    let bits = 32;
    for (let k = 0; k < 5; k++) if (inside(p, PHANTOM_CENTRES[f][k])) bits |= 1 << k;
    out += String.fromCharCode(48 + bits);
  }
  return out;
}

/** Is the point inside the solid dodecahedron? */
export const inSolid = (p: Vec3): boolean => FACES.every((f) => dot(f.n, p) <= 1);
