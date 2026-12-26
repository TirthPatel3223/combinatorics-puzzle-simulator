/** Directions of faces and corners, and the names of what turns about them. */

import { type Mat3, type Vec3, add, axisAngleMat3, cross, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { TIPS } from './scramble';
import type { Face, Grip, LookFrom, PreTurn, Side, Spec } from './spec';
import { type Surf, plane } from './surface';

export const D = Math.PI / 180;
export const X: Vec3 = [1, 0, 0];
export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];
export const O: Vec3 = [0, 0, 0];
export const neg = (v: Vec3): Vec3 => scale(v, -1);

export const rotvec = ([x, y, z]: readonly number[]): Mat3 => axisAngleMat3(normalize([x, y, z]), length([x, y, z]));
/** The direction at an azimuth from the front round to the right, and a height, in degrees. */
export const look = (azimuth: number, elevation: number): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

/** Right, left, up, down, front, back. */
export const CUBE: readonly Vec3[] = [X, neg(X), Y, neg(Y), Z, neg(Z)];
const S3 = Math.sqrt(1 / 3);
const corner = (name: string): Vec3 => [name[2] === 'R' ? S3 : -S3, name[0] === 'U' ? S3 : -S3, name[1] === 'F' ? S3 : -S3];
/** The four lines a Skewb turns about, by one end each. */
const LINES = ['UFR', 'UBL', 'DFL', 'DBR'] as const;
const FAR_END: Readonly<Record<string, string>> = { UFR: 'DBL', UBL: 'DFR', DFL: 'UBR', DBR: 'UFL' };

export const BOX_VIEWS: Spec['views'] = {
  corner: { dir: look(38, 28), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: look(0, 45), up: Y },
};

/** Four planes and the eight halves on their sides, turned by `r` in the body, `off` from the origin towards the four ends in LINES. */
export function skewb(r: Mat3 | null = null, off = 0): { cuts: Surf[]; grips: Grip[]; halves: true } {
  const at = (name: string) => (r ? mat3Vec(r, corner(name)) : corner(name));
  const cuts = LINES.map((n) => plane(at(n), off));
  const grips = [0, 1].flatMap((end) =>
    LINES.map((n, i): Grip => {
      const name = end ? FAR_END[n] : n;
      return { name, label: `the half round ${name}`, group: 'Corners', axis: at(name), region: [[cuts[i], end ? -1 : 1]], degrees: 120 };
    }),
  );
  // The upper corners first.
  grips.sort((a, b) => Number(b.name[0] === 'U') - Number(a.name[0] === 'U'));
  return { cuts, grips, halves: true };
}

/** The grip that undoes a turn of the solved shape, and how it is written to do so. */
export function hidden(of: Grip, name: string, degrees: number): { grip: Grip; lead: string } {
  return { grip: { ...of, name, label: `${of.label} by ${Math.abs(degrees)}°`, group: 'Line up', degrees: Math.abs(degrees), odd: true, rank: -1 }, lead: degrees > 0 ? name : `${name}'` };
}

const ELEVATION = Math.atan(0.5);
const ring = (azimuth: number, sign: 1 | -1): Vec3 => [Math.cos(ELEVATION) * Math.sin(azimuth * D), sign * Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.cos(azimuth * D)];
/** The faces of a Megaminx as elsewhere in the app. */
export const MINX: ReadonlyArray<{ readonly name: string; readonly n: Vec3 }> = [
  { name: 'U', n: Y },
  { name: 'F', n: ring(0, 1) },
  { name: 'R', n: ring(72, 1) },
  { name: 'BR', n: ring(144, 1) },
  { name: 'BL', n: ring(216, 1) },
  { name: 'L', n: ring(288, 1) },
  { name: 'D', n: neg(Y) },
  { name: 'DR', n: ring(36, -1) },
  { name: 'DBR', n: ring(108, -1) },
  { name: 'B', n: ring(180, -1) },
  { name: 'DBL', n: ring(252, -1) },
  { name: 'DL', n: ring(324, -1) },
];
export const MINX_VIEWS: Spec['views'] = {
  corner: { dir: normalize(add(add(MINX[0].n, MINX[1].n), MINX[2].n)), up: Y },
  face: { dir: MINX[1].n, up: Y },
  edge: { dir: normalize(add(MINX[0].n, MINX[1].n)), up: Y },
};

/** The measuring tools hold the dodecahedron another way: its normals there, in their order. */
const G = (1 + Math.sqrt(5)) / 2;
export const FITTED: readonly Vec3[] = [1, -1].flatMap((a) => [G, -G].flatMap((b): Vec3[] => [[0, a, b], [a, b, 0], [b, 0, a]])).map(normalize);
/** Turns a direction of the measuring tools into the app's. */
export const FROM_FIT: Mat3 = (() => {
  const y = FITTED[0];
  const z = normalize(sub(FITTED[1], scale(y, dot(y, FITTED[1]))));
  return [...cross(y, z), ...y, ...z] as unknown as Mat3;
})();
/** The number of the app's face that the tools' face j becomes. */
export const minxOf = (j: number): number => {
  const n = mat3Vec(FROM_FIT, FITTED[j]);
  return MINX.findIndex((f) => dot(f.n, n) > 0.999);
};
export const turnFromFit = (r: readonly number[]): Mat3 => mat3Mul(mat3Mul(FROM_FIT, rotvec(r)), mat3Transpose(FROM_FIT));

/** Twelve layers beyond the given cuts, in the order of MINX. */
export function minx(cut: (n: Vec3) => Surf, r: Mat3 | null = null): { cuts: Surf[]; grips: Grip[] } {
  const axes = MINX.map((f) => (r ? mat3Vec(r, f.n) : f.n));
  const cuts = axes.map(cut);
  return { cuts, grips: axes.map((axis, i) => ({ name: MINX[i].name, label: `the ${MINX[i].name} layer`, group: 'Layers', axis, region: [[cuts[i], 1]], degrees: 72 })) };
}

/** The faces of a solid with these outward normals, whose own centre lies at -c from the mechanism's. */
export const solid = (normals: readonly Vec3[], colors: readonly number[] | null = null, c: Vec3 = O, d = 1): Face[] => normals.map((n, i) => ({ s: plane(n, d - dot(n, c)), color: colors ? colors[i] : 0 }));

const S2 = Math.SQRT2;
const S6 = Math.sqrt(6);
/** The corners of a tetrahedron as on the app's Pyraminx: top, left, right, back. */
export const TETRA: ReadonlyArray<{ readonly name: string; readonly v: Vec3 }> = [
  { name: 'U', v: Y },
  { name: 'L', v: [-S6 / 3, -1 / 3, S2 / 3] },
  { name: 'R', v: [S6 / 3, -1 / 3, S2 / 3] },
  { name: 'B', v: [0, -1 / 3, (-2 * S2) / 3] },
];
/** Its faces: down, right, left, front; each lies across from the corner with its number. */
export const TETRA_FACES: readonly Vec3[] = TETRA.map((t) => neg(t.v));
export const TETRA_VIEWS: Spec['views'] = {
  corner: { dir: look(-58, 18), up: Y },
  face: { dir: TETRA_FACES[3], up: Y },
  edge: { dir: normalize(add(TETRA_FACES[1], TETRA_FACES[3])), up: Y },
};

/** Four corner layers beyond the given cuts, and the tips beyond others. */
export function tetra(cut: (v: Vec3, i: number) => Surf, tip?: (v: Vec3) => Surf, r: Mat3 | null = null): { cuts: Surf[]; grips: Grip[] } {
  const axes = TETRA.map((t) => (r ? mat3Vec(r, t.v) : t.v));
  const cuts = [...axes.map(cut), ...(tip ? axes.map(tip) : [])];
  const grips = axes.map((axis, i): Grip => ({ name: TETRA[i].name, label: `the ${TETRA[i].name} layer`, group: 'Corners', axis, region: [[cuts[i], 1]], degrees: 120, rank: 1 }));
  const tips = tip ? axes.map((axis, i): Grip => ({ name: TETRA[i].name.toLowerCase(), label: `the ${TETRA[i].name} tip`, group: TIPS, axis, region: [[cuts[4 + i], 1]], degrees: 120, rank: 2 })) : [];
  return { cuts, grips: [...grips, ...tips] };
}

export const pre = (axis: Vec3, degrees: number, region: ReadonlyArray<readonly [number, Side]>): PreTurn => ({ axis, degrees, region });
/** Views that look at the body as a photo does. */
export const seen = (dir: Vec3, base: Spec['views'], up: Vec3 = Y): Record<'corner' | 'face' | 'edge', LookFrom> => ({ ...base, corner: { dir: normalize(dir), up } });
