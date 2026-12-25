/**
 * The frame, the 24 rotations of the cube, and the moves.
 *
 * Frame: x to the right, y up, z to the front. A 2x2x2 inside turns about x, y and z; each of its eight corners carries a
 * tip that also turns on its own, a third of a revolution about the corner's diagonal. A tip leans on nothing beside it,
 * so nothing ever blocks.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, normalize } from '../puzzle/vec';

export interface Axis {
  readonly name: string;
  readonly dir: Vec3;
}

export const FACES: readonly Axis[] = [
  { name: 'U', dir: [0, 1, 0] },
  { name: 'D', dir: [0, -1, 0] },
  { name: 'R', dir: [1, 0, 0] },
  { name: 'L', dir: [-1, 0, 0] },
  { name: 'F', dir: [0, 0, 1] },
  { name: 'B', dir: [0, 0, -1] },
];

/** The signs of the eight corners, and each corner's name from its three faces, such as ufr. */
export const CORNERS: readonly (Axis & { readonly signs: Vec3 })[] = [1, -1].flatMap((y) =>
  [1, -1].flatMap((z) =>
    [1, -1].map((x) => {
      const signs: Vec3 = [x, y, z];
      return { signs, dir: normalize(signs), name: (y > 0 ? 'u' : 'd') + (z > 0 ? 'f' : 'b') + (x > 0 ? 'r' : 'l') };
    }),
  ),
);
export const CORNER_NAMES: readonly string[] = CORNERS.map((c) => c.name);

/** The corner whose octant holds the point. */
export function cornerOf(p: Vec3): number {
  let best = 0;
  for (let v = 1; v < 8; v++) if (dot(CORNERS[v].dir, p) > dot(CORNERS[best].dir, p)) best = v;
  return best;
}

/** Opposite planes share a colour: the index in COLORS of the plane whose normal points to this corner. */
export function colorOf(signs: Vec3): number {
  const [x, y, z] = signs;
  // The one sign that differs from the other two decides: none 0, x 1, z 2, y 3.
  return x === y && y === z ? 0 : y === z ? 1 : x === y ? 2 : 3;
}

// ---------------------------------------------------------------- the rotation group

const clean = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;

/** The 24 rotations of the cube, identity first. */
export const GROUP: readonly Mat3[] = (() => {
  const gens = [FACES[0], FACES[2]].map((f) => clean(axisAngleMat3(f.dir, Math.PI / 2)));
  const out: Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  const seen = new Set([out[0].join()]);
  for (let i = 0; i < out.length; i++) {
    for (const g of gens) {
      const m = clean(mat3Mul(g, out[i]));
      if (seen.has(m.join())) continue;
      seen.add(m.join());
      out.push(m);
    }
  }
  return out;
})();
export const GROUP_SIZE = GROUP.length;

const INDEX = new Map(GROUP.map((m, i) => [m.join(), i]));
export function groupIndex(m: Mat3): number {
  const i = INDEX.get(clean(m).join());
  if (i === undefined) throw new Error('not a rotation of the cube');
  return i;
}

/** MUL[a * 24 + b] is the index of GROUP[a] · GROUP[b] (b first). */
export const MUL: Int8Array = Int8Array.from({ length: GROUP_SIZE * GROUP_SIZE }, (_, i) =>
  groupIndex(mat3Mul(GROUP[Math.floor(i / GROUP_SIZE)], GROUP[i % GROUP_SIZE])),
);

// ---------------------------------------------------------------- moves

/** What turns: one half of the puzzle (an index in FACES) or one tip (an index in CORNERS). */
export interface Part {
  readonly tip: boolean;
  readonly i: number;
}

export interface Move extends Part {
  /** Clockwise seen from outside: quarters for a face (1, 2 or -1), thirds for a tip (1 or -1). */
  readonly k: 1 | 2 | -1;
}

export const axisOf = (p: Part): Vec3 => (p.tip ? CORNERS : FACES)[p.i].dir;
export const invertMove = (m: Move): Move => ({ ...m, k: m.k === 2 ? 2 : m.k === 1 ? -1 : 1 });
/** Right-handed angle about the outward axis that the carried pieces turn by. */
export const moveAngle = (m: Move): number => (-m.k * 2 * Math.PI) / (m.tip ? 3 : 4);

const ELEMENT = new Map<string, number>();
/** Group element applied to the pieces a move carries. */
export function moveElement(m: Move): number {
  const key = `${m.tip}${m.i},${m.k}`;
  let g = ELEMENT.get(key);
  if (g === undefined) ELEMENT.set(key, (g = groupIndex(axisAngleMat3(axisOf(m), moveAngle(m)))));
  return g;
}
