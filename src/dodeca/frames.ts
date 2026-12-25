import { type Mat3, type Vec3, axisAngleMat3, add, cross, dot, mat3Vec, mat3Mul, normalize, scale, sub } from '../puzzle/vec';
import { FACES, GROUP } from '../megaminx/geometry';

/** Directions and rotation groups the specs are built from. The dodecahedron stands as in src/megaminx: U up, F in front, inradius 1. */
export interface Axis {
  readonly id: string;
  readonly n: Vec3;
}
export const DODECA_GROUP: readonly Mat3[] = GROUP;
export const DODECA_FACES: readonly Axis[] = FACES.map((f) => ({ id: f.name, n: f.n }));

const near = (a: Vec3, b: Vec3) => dot(a, b) > 0.4 && dot(a, b) < 0.99;
/** Edges are named after their two faces, corners after their three, in the order of FACES. */
export const DODECA_EDGES: readonly Axis[] = DODECA_FACES.flatMap((a, i) => DODECA_FACES.slice(i + 1).flatMap((b) => (near(a.n, b.n) ? [{ id: a.id + b.id, n: normalize(add(a.n, b.n)) }] : [])));
export const DODECA_CORNERS: readonly Axis[] = DODECA_FACES.flatMap((a, i) =>
  DODECA_FACES.slice(i + 1).flatMap((b, j) => DODECA_FACES.slice(i + j + 2).flatMap((c) => (near(a.n, b.n) && near(b.n, c.n) && near(a.n, c.n) ? [{ id: a.id + b.id + c.id, n: normalize(add(add(a.n, b.n), c.n)) }] : []))),
);

/** Five axes round every face, `polar` from its middle and `turn` clockwise from the line to a corner; named a to e clockwise. */
export function roundFaces(polar: number, turn: number): Axis[] {
  return DODECA_FACES.flatMap(({ id, n }) => {
    // The corner that is highest on the face, or for U and D the one furthest forward.
    const corners = DODECA_CORNERS.filter((v) => dot(v.n, n) > 0.7);
    const first = corners.reduce((a, b) => (b.n[1] * 10 + b.n[2] > a.n[1] * 10 + a.n[2] + 1e-6 || (Math.abs(b.n[1] * 10 + b.n[2] - a.n[1] * 10 - a.n[2]) < 1e-6 && b.n[0] > a.n[0]) ? b : a));
    const u = normalize(sub(first.n, scale(n, dot(first.n, n))));
    return [0, 1, 2, 3, 4].map((k) => {
      const v = mat3Vec(axisAngleMat3(n, -(turn + (k * 2 * Math.PI) / 5)), u);
      return { id: id + 'abcde'[k], n: normalize(add(scale(n, Math.cos(polar)), scale(v, Math.sin(polar)))) };
    });
  });
}
/** Two axes on every edge, `lean` from its middle towards each end. */
export function alongEdges(lean: number): Axis[] {
  return DODECA_EDGES.flatMap((e) => {
    const ends = DODECA_CORNERS.filter((v) => dot(v.n, e.n) > 0.9);
    return ends.map((v, k) => ({ id: e.id + 'ab'[k], n: normalize(add(scale(e.n, Math.cos(lean)), scale(normalize(sub(v.n, scale(e.n, dot(v.n, e.n)))), Math.sin(lean)))) }));
  });
}

/** A cube in its usual place: U up, F in front, R to the right. */
export const CUBE_FACES: readonly Axis[] = [
  { id: 'U', n: [0, 1, 0] }, { id: 'D', n: [0, -1, 0] }, { id: 'F', n: [0, 0, 1] }, { id: 'B', n: [0, 0, -1] }, { id: 'R', n: [1, 0, 0] }, { id: 'L', n: [-1, 0, 0] },
];
export const CUBE_EDGES: readonly Axis[] = CUBE_FACES.flatMap((a, i) => CUBE_FACES.slice(i + 1).flatMap((b) => (Math.abs(dot(a.n, b.n)) < 0.1 ? [{ id: a.id + b.id, n: normalize(add(a.n, b.n)) }] : [])));
export const CUBE_GROUP: readonly Mat3[] = CUBE_FACES.flatMap(({ n: z }) => CUBE_FACES.flatMap(({ n: x }) => {
  if (Math.abs(dot(x, z)) > 0.1) return [];
  const y = cross(z, x);
  return [[x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] as Mat3];
}));

/** Hanoiminx: hexagons F, R, L and D, and opposite them the triangles B, DL, DR and U. */
const lean = (degrees: number): Vec3 => normalize([Math.sqrt(8) * Math.sin((degrees * Math.PI) / 180), 1, Math.sqrt(8) * Math.cos((degrees * Math.PI) / 180)]);
export const HANOI_HEXAGONS: readonly Axis[] = [{ id: 'F', n: lean(0) }, { id: 'R', n: lean(120) }, { id: 'L', n: lean(240) }, { id: 'D', n: [0, -1, 0] }];
export const HANOI_TRIANGLES: readonly Axis[] = HANOI_HEXAGONS.map((h, i) => ({ id: ['B', 'DL', 'DR', 'U'][i], n: scale(h.n, -1) }));
/** The twelve rotations of a tetrahedron with these corners. */
export const HANOI_GROUP: readonly Mat3[] = [0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((k) => {
  const [a, b] = [HANOI_HEXAGONS[3].n, HANOI_HEXAGONS[i].n];
  // First the corner D to corner i, then a turn round that one.
  const half = normalize(add(a, b));
  const to = i === 3 ? axisAngleMat3(a, 0) : axisAngleMat3(half, Math.PI);
  return mat3Mul(axisAngleMat3(b, (k * 2 * Math.PI) / 3), to);
}));
/** The five rotations about U. */
export const FIVE_GROUP: readonly Mat3[] = [0, 1, 2, 3, 4].map((k) => axisAngleMat3(DODECA_FACES[0].n, (k * 2 * Math.PI) / 5));
