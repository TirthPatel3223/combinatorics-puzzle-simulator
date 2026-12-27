/**
 * LimCube's puzzles with a flat-cut core under curved cuts. The Morphos: the cones of a Curvy Copter over the halves of a Skewb
 * (Deidamia, Helena, Marinita) or of a 2x2x2 (Helenor Octavia). The Venom Cube: a hollow 2x2x2 whose edges turn too. The Circle
 * Pyramorphixes: a tetrahedron cut like a 2x2x2, with a round layer in every side. Where the numbers come from: docs/cubicle-copters.md.
 */

import { type Vec3, dot, normalize, scale } from '../../puzzle/vec';
import { DEIDAMIA_ALGORITHMS, HELENA_ALGORITHMS, MARINITA_ALGORITHMS, OCTAVIA_ALGORITHMS } from '../algorithms';
import { type Draft, type Family, BLACK, BLUE, CORNERS, CUBE, EDGES, FACES, GREEN, HALVES, ORANGE, PLAIN, SKEWBS, STICKERS, TETRA_GROUP, X, Y, YELLOW, Z, aim, at, cutsOf, grip, word } from '../kit';
import type { Cut, Face, Grip } from '../spec';
import { type Surf, allOf, cylinder, grown, plane } from '../surface';
import { edgeCones, edgeGrips, tipped } from './copters';

const S3 = Math.sqrt(3);
const HALF_CUTS = [X, Y, Z].map((n) => plane(n, 0));

/**
 * The cones round the edges, fitted to flattened photos: the tip of each on its axis and how fast it opens. The arcs of opposite edges
 * end just short of the middle of a face, where the real puzzles are open. From `bend` on, away from the axis, a cone grows steeper, so
 * that it ends in the corners of the cube, as the petals do.
 * The round holes: how far out, how wide, and where they end; how much is left between a hole and the cut behind it.
 */
export const MORPHO = { tip: -0.08, slope: 1.2, bend: 0.78, power: 2, holes: { corner: { at: 0.7, r: 0.165, floor: 0.75 }, inner: { at: 0.28, r: 0.105, floor: 0.8 } }, floor: 0.03 };
const cut = (a: Vec3): Surf => {
  const { tip, slope, bend, power } = MORPHO;
  const rise = Math.SQRT2 - tip - slope;
  const curve = Array.from({ length: 9 }, (_, i) => bend + ((1 - bend) * i) / 8).map((r): [number, number] => [r, tip + slope * r + rise * ((r - bend) / (1 - bend)) ** power]);
  const steep = slope + (rise * power) / (1 - bend);
  return { kind: 'lathe', a: normalize(a), line: [[0, tip], ...curve, [1.3, Math.SQRT2 + 0.3 * steep]], by: 0 };
};
const CONES = edgeCones(cut);
const SKEW_CUTS = CORNERS.slice(0, 4).map((c) => plane(at(c), 0));
const BUTTERFLY = {
  jumbles: true, scramble: 22, rounds: 8, walk: 16,
  // The openings in the middles of the faces.
  crumb: 1.2e-3,
  // In every corner the tips of three petals meet over one part inside.
  hidden: (p: Vec3) => Math.min(...p.map(Math.abs)) > 0.4, yields: true,
} as const;
const SOLID = { ...PLAIN, through: true };
const PAINTED = { ...SOLID, round: 0.01, ridge: 0.014, inner: 0.007 };
const EDGE_TURNS = edgeGrips(cut, EDGES, 'Edges', 2);

/** A round hole in each quarter of every face. It ends before the cone behind the petal, that of the edge beyond the corner. */
const holes = ({ at: a, r, floor }: { at: number; r: number; floor: number }): Surf[] =>
  FACES.flatMap(({ n }) =>
    CORNERS.map(at).filter((c) => dot(c, n) > 0).map((c) => {
      const off: Vec3 = [c[0] - n[0], c[1] - n[1], c[2] - n[2]];
      return allOf([cylinder(scale(off, a), n, r), -1], [plane(n, floor), 1], [grown(cut(off), -MORPHO.floor), -1]);
    }),
  );

const deidamia = (): Draft => ({
  ...CUBE, name: 'LimCube Morpho Deidamia', kind: 'Skewb + edge turns', meta: 'LimCube', example: "UFR UF UFR' UF",
  about: 'A butterfly named after a blue Morpho. Eight halves turn round the corners by 120 degrees as on a Skewb, and twelve edges by 180 degrees as on a Curvy Copter. An edge also stops part of the way, where cuts of its neighbours or the flat cuts of the Skewb line up; from there the cube loses its shape.',
  cuts: cutsOf(...CONES, ...SKEW_CUTS), grips: [...EDGE_TURNS, ...SKEWBS], look: { ...STICKERS, border: 0.038, corner: 0.03, round: 0.018, ridge: 0.05 }, ...BUTTERFLY, algorithms: DEIDAMIA_ALGORITHMS,
});

const helena = (): Draft => {
  /** Every edge piece is split along the edge of the cube. */
  const split = EDGES.map((e, i): Cut => {
    const [a, b] = [...e].map((f) => at(f));
    const near = EDGES.flatMap((f, j) => (Math.abs(dot(at(e), at(f)) - 1) < 1e-9 ? [[j, -1] as const] : []));
    return { s: plane([a[0] - b[0], a[1] - b[1], a[2] - b[2]], 0), within: [[i, 1], ...near] };
  });
  return {
    ...deidamia(), name: 'LimCube Morpho Helena', kind: 'Skewb + edge turns',
    about: 'The Morpho Deidamia with one more cut: every piece on an edge of the cube is split along that edge. The new cuts lie flush with those of the Skewb once an edge has turned by 35.3 degrees, which gives it stops the Deidamia does not have.',
    cuts: [...cutsOf(...CONES, ...SKEW_CUTS), ...split], algorithms: HELENA_ALGORITHMS, rounds: 11,
  };
};

const marinita = (): Draft => ({
  ...deidamia(), name: 'LimCube Morpho Marinita', kind: 'Skewb + edge turns',
  about: 'The Morpho Deidamia cut once more like a 2×2×2, with a round hole in every corner. The halves of the 2×2×2 do not turn: their cuts only help the edges, which stop where these meet the cuts of the Skewb, 54.7 degrees on.',
  cuts: cutsOf(...CONES, ...SKEW_CUTS, ...HALF_CUTS), holes: holes(MORPHO.holes.corner), look: PAINTED, algorithms: MARINITA_ALGORITHMS, rounds: 11,
});

const octavia = (): Draft => ({
  ...marinita(), name: 'LimCube Morpho Helenor Octavia', kind: '2×2 + edge turns', example: "U UF U' UF",
  about: 'It looks like the Morpho Marinita with twice as many holes, but the core is the other one: the six halves of a 2×2×2 turn by 90 degrees, and the cuts of the Skewb only help the edges. The edges turn by 180 degrees and to the stops between.',
  holes: [...holes(MORPHO.holes.corner), ...holes(MORPHO.holes.inner)], grips: [...EDGE_TURNS, ...HALVES.map((g): Grip => ({ ...g, rank: 1 }))],
  algorithms: OCTAVIA_ALGORITHMS, rounds: 11,
});

/**
 * The Venom Cube: how thick its frames are, the bars round a window, and what is inside: a black ball with six black arms so long and
 * so wide, each with a cap in the colour of the side it points to,
 * behind the opening in the middle of that side.
 */
export const VENOM = { thick: 0.17, bar: 0.13, ball: 0.5, arm: { long: 0.822, wide: 0.175 }, middle: 0.17 };
const venom = (): Draft => {
  const corner = (c: Vec3) => plane(c, 1 / S3);
  const inside = 1 - VENOM.thick;
  const { ball, arm } = VENOM;
  const black = { color: 6, inner: true };
  const core: Face[] = [
    ...[...FACES.map(({ n }) => n), ...[...EDGES, ...CORNERS].map(at)].map((n) => ({ s: plane(n, ball), ...black })),
    ...[X, Y, Z].flatMap((a, k) => FACES.map(({ n }, i) => ({ s: plane(n, dot(n, a) ? arm.long : arm.wide), ...black, ...(dot(n, a) ? { color: i } : {}), part: k + 1 }))),
  ];
  /** A window in each of the eight triangles of every face. */
  const windows = FACES.flatMap(({ n }) =>
    EDGES.map(at).filter((e) => dot(e, n) > 0).flatMap((e) => {
      const u: Vec3 = [e[0] - n[0], e[1] - n[1], e[2] - n[2]];
      const w: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      return ([1, -1] as const).map((k) => allOf([plane(u, 1 - VENOM.bar * 1.25), -1], [plane(scale(w, k), VENOM.bar), 1], [plane([u[0] - k * w[0], u[1] - k * w[1], u[2] - k * w[2]], VENOM.bar), 1], [plane(n, 0.6), 1]));
    }),
  );
  return {
    ...CUBE, name: 'LimCube Venom Cube', kind: '2×2 + edge turns', meta: 'LimCube', example: "U UF R UF",
    about: 'A hollow 2×2×2 of twenty-four frames, two on every edge, each with a triangle on two sides of the cube. The halves turn by 90 degrees and the edges by 180 degrees, and nothing ever locks. The ball inside is a 2×2×2 of its own and shows which way round the halves are.',
    body: [...CUBE.body, ...core], colors: [...CUBE.colors, BLACK], shell: allOf(...FACES.map(({ n }) => [plane(n, inside), -1] as const)), hidden: true,
    // Between the frames the cuts leave parts that belong to none of them, and the corners of the arms do not matter.
    specks: (p) => {
      const [a, b, c] = p.map(Math.abs).sort((x, y) => y - x);
      return (a > inside && a + b - c < 1) || (a < inside && a + b + c > 1);
    },
    holes: [...windows, ...FACES.map(({ n }) => allOf([cylinder([0, 0, 0], n, VENOM.middle), -1], [plane(n, inside), 1]))],
    cuts: cutsOf(...HALF_CUTS, ...CORNERS.map((c) => corner(at(c)))),
    grips: [
      ...HALVES,
      ...EDGES.map((e) => grip(e, `${word(e)} edge`, 'Edges', at(e), CORNERS.map(at).filter((c) => dot(c, at(e)) > 1.5).map((c) => [corner(c), 1] as const), 180, 3)),
    ],
    look: { ...SOLID, round: 0.02, ridge: 0.03, inner: 0.01 }, scramble: 40,
  };
};

/** The Circle Pyramorphixes: how far from the middle of a side its circle is, and the slope of its cone. The middles of the edges are 1 from the centre. */
export const CIRCLE = { rho: 0.79, slope: 0.55 };
const SIDES = ['UFR', 'DBR', 'UBL', 'DFL'] as const;
const TIPS = CORNERS.filter((c) => !SIDES.some((s) => s === c));
const round = (c: string): Surf => tipped(at(c), 1 / S3 - CIRCLE.slope * CIRCLE.rho, CIRCLE.slope);
const pyramorphix = (tips: boolean): Draft => {
  const names: readonly string[] = tips ? [...SIDES, ...TIPS] : SIDES;
  return {
    name: `LimCube Circle Pyramorphix ${tips ? 'II' : 'I'}`, kind: 'Tetrahedron', meta: 'LimCube', example: tips ? "U UFR R' UFR'" : "L U D U",
    about: tips
      ? 'A tetrahedron that turns like a 2×2×2 and has a round layer about each of its four sides and its four tips. These turn by 120 degrees, the halves by 90 degrees, and every turn is possible at any time. A quarter turn of a half changes the shape.'
      : 'A tetrahedron that turns like a 2×2×2, with a circle in each of its four sides that turns by 120 degrees. The tips have no such layer: a circle is locked while a piece without one lies across it. A quarter turn of a half changes the shape.',
    body: SIDES.map((c, i): Face => ({ s: plane(at(c), 1 / S3), color: i })), colors: [GREEN, YELLOW, BLUE, ORANGE], group: TETRA_GROUP,
    views: { corner: { dir: aim(20, 18), up: Y }, face: { dir: [1, 1, 1], up: Y }, edge: { dir: Z, up: Y } },
    cuts: cutsOf(...HALF_CUTS, ...names.map(round)),
    grips: [...HALVES.map((g): Grip => ({ ...g, rank: 1 })), ...names.map((c, i) => grip(c, `${word(c)} ${i < 4 ? 'circle' : 'tip circle'}`, 'Circles', at(c), [[round(c), 1]], 120, 2))],
    look: { ...SOLID, round: 0.024, ridge: 0.05, inner: 0.014 }, shifts: true, ...(tips ? { crumb: 1e-3 } : { bandaged: true }), scramble: 30,
  };
};

export const MORPHOS: Family = {
  'fangshi-limcube-morpho-deidamia': deidamia,
  'fangshi-limcube-morpho-helena': helena,
  'fangshi-limcube-morpho-marinita': marinita,
  'fangshi-limcube-morpho-helenor-octavia': octavia,
  'fangshi-limcube-venom-cube': venom,
  'limcube-circle-pyramorphix-i': () => pyramorphix(false),
  'limcube-circle-pyramorphix-ii': () => pyramorphix(true),
};
