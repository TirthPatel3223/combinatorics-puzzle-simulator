/**
 * The truncated icosahedron: 12 pentagons on the face axes of a dodecahedron, 20 hexagons on its vertex
 * axes. The puzzle turns about the 20 hexagon axes only.
 *
 * Frame: that of ../megaminx/geometry (x right, y up, z to the front). The white pentagon is on top, the
 * grey one below it. Turning parts are named by ring from the top and clockwise as seen from above:
 * A1-A5 touch the white pentagon, then B1-B5 and C1-C5, and D1-D5 touch the grey one.
 */

import { FACES, GROUP } from '../megaminx/geometry';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type Vec3, add, dot, mat3Vec, normalize } from '../puzzle/vec';
import { CUT, HEX_DISTANCE, PENT_DISTANCE } from './config';

export { GROUP };
export const PENTAGONS: readonly Vec3[] = FACES.map((f) => f.n);

export type TurnName = `${'A' | 'B' | 'C' | 'D'}${1 | 2 | 3 | 4 | 5}`;

const RINGS = ['A', 'B', 'C', 'D'] as const;

/** Names and outward axes of the 20 hexagons, ring by ring. */
const HEX: readonly { readonly name: TurnName; readonly n: Vec3 }[] = (() => {
  const dirs: Vec3[] = [];
  for (let a = 0; a < 12; a++)
    for (let b = a + 1; b < 12; b++)
      for (let c = b + 1; c < 12; c++) {
        const [p, q, r] = [PENTAGONS[a], PENTAGONS[b], PENTAGONS[c]];
        if (dot(p, q) > 0.4 && dot(q, r) > 0.4 && dot(p, r) > 0.4) dirs.push(normalize(add(add(p, q), r)));
      }
  // Clockwise from above is falling azimuth. The front one (or the one just left of the front) comes first.
  const turn = (n: Vec3) => {
    const az = (Math.atan2(n[0], n[2]) * 180) / Math.PI;
    return Math.round((720 - az) % 360);
  };
  return RINGS.flatMap((ring, r) =>
    dirs
      .slice()
      .sort((p, q) => q[1] - p[1] || 0)
      .slice(5 * r, 5 * r + 5)
      .sort((p, q) => turn(p) - turn(q))
      .map((n, i) => ({ name: `${ring}${i + 1}` as TurnName, n })),
  );
})();

export const TURNS: readonly TurnName[] = HEX.map((h) => h.name);
export const HEXAGONS: readonly Vec3[] = HEX.map((h) => h.n);
export const TURN_COUNT = TURNS.length;
export const turnIndex = (name: string): number => TURNS.indexOf(name as TurnName);

/** The 32 outer faces: pentagons 0-11, then hexagons 12-31. */
export const FACE_NORMALS: readonly Vec3[] = [...PENTAGONS, ...HEXAGONS];
export const FACE_DISTANCE = (f: number): number => (f < 12 ? PENT_DISTANCE : HEX_DISTANCE);
export const SOLID: readonly Plane[] = FACE_NORMALS.map((n, f) => halfSpace(n, FACE_DISTANCE(f)));

export function faceOf(n: Vec3): number {
  return FACE_NORMALS.findIndex((m) => dot(m, n) > 1 - 1e-6);
}

/** Do two parts overlap, so that one can block the other? (Axes 41.8° or 70.5° apart.) */
export const overlaps = (a: number, b: number): boolean => a !== b && dot(HEXAGONS[a], HEXAGONS[b]) > 0;

/** Is the point beyond the cut of hexagon h? */
export const inCap = (p: Vec3, h: number): boolean => dot(HEXAGONS[h], p) > CUT;

/** TURN_MAP[g][h]: the hexagon that rotation g of the solid carries hexagon h to. */
export const HEX_MAP: readonly (readonly number[])[] = GROUP.map((g) =>
  HEXAGONS.map((n) => {
    const m = mat3Vec(g, n);
    return HEXAGONS.findIndex((k) => dot(k, m) > 1 - 1e-6);
  }),
);
