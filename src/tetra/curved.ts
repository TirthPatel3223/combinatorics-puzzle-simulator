import { type Vec3, add, dot, normalize, scale } from '../puzzle/vec';
import { CURVED } from './config';
import { type Constraint, type Region, type RoundDef, places } from './round';
import { FACE_NORMALS, V } from './directions';

const FOUR = [0, 1, 2, 3] as const;
const inside = (region: Region): Constraint => ({ region, inside: true });
const outside = (region: Region): Constraint => ({ region, inside: false });
/** The face a point lies nearest to. */
const nearestFace = (p: Vec3): number => FOUR.reduce<number>((a, b) => (dot(FACE_NORMALS[b], p) > dot(FACE_NORMALS[a], p) + 1e-9 ? b : a), 0);

// ---------------------------------------------------------------- QiYi DuoMo Cube

/**
 * Every corner turns a cup round its axis: a flat floor and an upright round wall. A piece is known by the cups
 * it lies in: corners in one, edges in two (two petals joined inside), face centres in three.
 */
export function duomo(colours: readonly number[]): RoundDef {
  const { floor, wall } = CURVED.duomo;
  const cups = V.map((n): Region => ({ type: 'cup', n, r: wall, lo: floor }));
  const tetra = FACE_NORMALS.map((n): Constraint => ({ region: { type: 'half', n, d: 1 }, inside: true, outer: true }));
  const shell = (p: Vec3) => Math.max(...FACE_NORMALS.map((n) => dot(n, p) - 1));
  // Just outside all cups, at the middle of an edge, the two corners meet half way.
  const nearer = [1, 2, 3].map((j) => inside({ type: 'half', n: normalize(add(V[j], scale(V[0], -1))), d: 0 }));
  const F = FACE_NORMALS[3];
  return {
    axes: V,
    shell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => ({ type: 'lathe', n: V[['U', 'L', 'R', 'B'].indexOf(grip)], profile: [[0, floor], [wall - 0.004, floor], [wall, 0.93], [4, 0.93 + (4 - wall) / Math.SQRT2]] }),
    kinds: [
      { name: 'corner', parts: [...tetra, outside(cups[1]), outside(cups[2]), outside(cups[3]), ...nearer], at: places(V[0]), tiles: [1, 2, 3].map((f) => add(scale(FACE_NORMALS[f], 1), scale(V[0], 1.4))) },
      {
        name: 'edge', parts: [...tetra, inside(cups[0]), inside(cups[1]), outside(cups[2]), outside(cups[3])], at: places(normalize(add(V[0], V[1]))),
        // A petal on each of the two faces beside the edge.
        tiles: [2, 3].map((f) => add(FACE_NORMALS[f], scale(add(V[0], V[1]), 0.45))),
      },
      { name: 'centre', parts: [...tetra, inside(cups[0]), inside(cups[1]), inside(cups[2]), outside(cups[3])], at: places(F), tiles: [F] },
    ],
    core: 0.12,
    across: 2 * Math.sqrt(6),
  };
}

