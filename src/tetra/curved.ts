import { type Vec3, add, axisAngleMat3, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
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


// ---------------------------------------------------------------- DianSheng Galaxy Carnation Tetrahedron

/**
 * A cone round every corner takes off a cap. Turned by 60 degrees round its corner, each of the three face cones
 * cuts a leaf out of it; after a turn by 60 degrees that leaf lies where the face cone is, and once all three
 * corners of a face have done so, the star in its middle turns together with three leaves.
 */
export function carnation(colours: readonly number[]): RoundDef {
  const { ball, discDeg, tip } = CURVED.carnation;
  const cap = Math.atan(Math.SQRT2);
  const balls = FACE_NORMALS.map((n) => ({ c: scale(n, 1 - ball), r: ball }));
  const shell = (p: Vec3) => Math.max(...balls.map((b) => length(sub(p, b.c)) - b.r));
  const outer = balls.map((b): Constraint => ({ region: { type: 'ball', ...b }, inside: true, outer: true }));
  // Deep inside, two face cones may not overlap: there the cut follows the cone they would touch along.
  const t = Math.tan((discDeg * Math.PI) / 180);
  const bend = -tip / (1 / t - Math.SQRT1_2);
  const profile: ReadonlyArray<readonly [number, number]> = [[0, 0], [bend, bend * Math.SQRT1_2], [4, 4 / t + tip]];
  const disc = (n: Vec3): Region => ({ type: 'lathe', n, profile });
  const caps = V.map((n): Region => ({ type: 'cone', n, angle: cap }));
  const click = axisAngleMat3(V[0], Math.PI / 3);
  const turned = [1, 2, 3].map((f) => mat3Vec(click, FACE_NORMALS[f]));
  const core = 0.42;
  const hollow = outside({ type: 'ball', c: [0, 0, 0], r: core });
  const leaf = turned[0];
  const F = FACE_NORMALS[3];
  // The two faces that share the edge a leaf lies on.
  const beside = [1, 2, 3].sort((a, b) => dot(FACE_NORMALS[b], leaf) - dot(FACE_NORMALS[a], leaf)).slice(0, 2);
  return {
    axes: V,
    shell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => {
      const k = ['U', 'L', 'R', 'B'].indexOf(grip[0]);
      return grip.endsWith('o') ? disc(FACE_NORMALS[k]) : caps[k];
    },
    kinds: [
      { name: 'corner', parts: [...outer, inside(caps[0]), ...turned.map((n) => outside(disc(n))), hollow], at: places(V[0]), tiles: [1, 2, 3].map((f) => add(FACE_NORMALS[f], scale(V[0], 1.4))) },
      { name: 'leaf', parts: [...outer, inside(caps[0]), inside(disc(leaf)), hollow], at: places(normalize(add(V[0], scale(leaf, 1.3)))), tiles: beside.map((f) => add(add(leaf, scale(V[0], 0.75)), scale(FACE_NORMALS[f], 0.4))) },
      { name: 'star', parts: [...outer, ...caps.map(outside), inside(disc(F)), hollow], at: places(F), tiles: [F] },
    ],
    core,
    across: 2 * Math.SQRT2 * 1.5,
  };
}
