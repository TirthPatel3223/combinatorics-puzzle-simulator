/**
 * Axes: x to the right (R), y up (U), z to the front (F). A Skewb: a corner turns the half of the cube around it by a third
 * of a revolution about its diagonal. The corners come in two tetrads: four PRONGED ones, which hold a gear, and four TALL
 * ones. A diagonal has one of each at its ends.
 */
import { type Mat3, type Vec3, IDENTITY3, axisAngleMat3, dot, mat3Mul, mat3Vec, scale } from '../puzzle/vec';

export const FACES = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
export type FaceId = (typeof FACES)[number];
export const FACE_NORMAL: Readonly<Record<FaceId, Vec3>> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
export const faceOf = (n: Vec3): FaceId => FACES.reduce((a, b) => (dot(FACE_NORMAL[b], n) > dot(FACE_NORMAL[a], n) ? b : a));

export interface Corner {
  readonly name: string;
  readonly vertex: Vec3;
  readonly pronged: boolean;
  /** Opposite corners share it, 0 to 3. */
  readonly diagonal: number;
}
export const CORNERS: readonly Corner[] = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'].map((name) => {
  const v: Vec3 = [name[2] === 'R' ? 1 : -1, name[0] === 'U' ? 1 : -1, name[1] === 'F' ? 1 : -1];
  return { name, vertex: v, pronged: v[0] * v[1] * v[2] > 0, diagonal: (v[1] * v[0] > 0 ? 0 : 2) + (v[2] * v[0] > 0 ? 0 : 1) };
});
export const opposite = (corner: number): number => CORNERS.findIndex((c) => dot(c.vertex, CORNERS[corner].vertex) === -3);
export const unit = (v: Vec3): Vec3 => scale(v, 1 / Math.hypot(...v));

const whole = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;
/** A third of a revolution about a corner, clockwise as seen from it. */
export const THIRD: readonly Mat3[] = CORNERS.map((c) => whole(axisAngleMat3(c.vertex, (-2 * Math.PI) / 3)));

/** The 12 rotations that keep the tetrads: all that turns can do to a piece. */
export const ROTATIONS: readonly Mat3[] = (() => {
  const out: Mat3[] = [IDENTITY3];
  const seen = new Set([IDENTITY3.join()]);
  for (let i = 0; i < out.length; i++)
    for (const g of THIRD) {
      const m = whole(mat3Mul(g, out[i]));
      if (!seen.has(m.join())) seen.add(m.join()), out.push(m);
    }
  return out;
})();
const INDEX = new Map(ROTATIONS.map((m, i) => [m.join(), i]));
/** PRODUCT[a][b]: rotation b, then a. */
export const PRODUCT: readonly (readonly number[])[] = ROTATIONS.map((a) => ROTATIONS.map((b) => INDEX.get(whole(mat3Mul(a, b)).join())!));
export const INVERSE: readonly number[] = PRODUCT.map((row) => row.indexOf(0));
/** Index of a third of a turn about a corner: [clockwise, anticlockwise]. */
export const THIRD_INDEX: readonly (readonly [number, number])[] = THIRD.map((m) => {
  const i = INDEX.get(m.join())!;
  return [i, INVERSE[i]];
});

export const same = (a: Vec3, b: Vec3): boolean => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
/** A rotation of the twelve that takes direction `a` to `b`. */
export const carry = (a: Vec3, b: Vec3): Mat3 => ROTATIONS.find((m) => same(mat3Vec(m, a), b))!;
