/**
 * Edge-turning puzzles: the Helicopter Cubes with flat cuts, the Curvy Copters with a cone round every edge, and the same cones in
 * a cuboctahedron, a hexagonal prism, half a cube and an octahedron. LanLan's Scopperil, a 4x4x4 in the solid of twelve rhombi, is
 * here as well. Where the numbers come from: docs/cubicle-copters.md.
 */

import { COPTER_ALGORITHMS, CUBO_ALGORITHMS, DISC_ALGORITHMS, FACED_ALGORITHMS, HELICOPTER_ALGORITHMS, HEXACOPTER_ALGORITHMS } from '../algorithms';
import { type Mat3, type Vec3, add, axisAngleMat3, dot, normalize, scale } from '../../puzzle/vec';
import { type Draft, type Family, BLUE, COLORS, CORNERS, CUBE, CUBE_GROUP, CUBE_VIEWS, D, EDGES, FACES, GREEN, ORANGE, PLAIN, RED, STICKERS, WHITE, X, Y, YELLOW, Z, at, cutsOf, grip, groupOf, neg, word } from '../kit';
import type { Cut, Face, Grip, InkCell, Look } from '../spec';
import { type Surf, anyOf, cylinder, gap, plane } from '../surface';

const S2 = Math.SQRT2;
const S3 = Math.sqrt(3);

/** A cone round an axis with its tip `tip` out from the centre, rising by `slope` for every step away from the axis: a layer lies beyond it. */
export const tipped = (a: Vec3, tip: number, slope: number): Surf => ({ kind: 'lathe', a: normalize(a), line: [[0, tip], [1, tip + slope]], by: 0 });
/** One that passes through the middles of the two faces beside the edge. */
export const curvy = (a: Vec3, slope: number): Surf => tipped(a, (1 - slope) / S2, slope);
export const edgeCones = (make: (a: Vec3) => Surf): Surf[] => EDGES.map((e) => make(at(e)));
/** The turns of the edges, whose cut is `make` of the axis. */
export const edgeGrips = (make: (a: Vec3) => Surf, names: readonly string[] = EDGES, group = 'Edges', rank = 1): Grip[] => names.map((e) => grip(e, `${word(e)} edge`, group, at(e), [[make(at(e)), 1]], 180, rank));

const JUMBLES = { jumbles: true, scramble: 0, walk: 16 } as const;
/** Half turns with algorithms between them, then the jumbling walk. */
const mixes = (algorithms: readonly string[], rounds = 8, scramble = 18) => ({ ...JUMBLES, algorithms, rounds, scramble });

// --- Flat cuts. ---

/** How far the cuts of the Helicopter Cubes are from the centre: through the middles of the faces. */
const flat = (a: Vec3): Surf => plane(a, 1 / S2);
const helicopter = (): Draft => ({
  ...CUBE, colors: [YELLOW, WHITE, RED, ORANGE, GREEN, BLUE], name: 'Z Helicopter Cube', kind: 'Edge turning', meta: 'Z', example: 'UF UR UF UR',
  about: 'The Helicopter Cube of Adam G. Cowan and Tom van der Zanden: every one of the twelve edges turns, and all cuts are flat. A half turn always fits. On the way there are stops where only some of the cuts line up, and from there on the cube loses its shape.',
  cuts: cutsOf(...edgeCones(flat)), grips: edgeGrips(flat), look: { ...STICKERS, border: 0.055, corner: 0.05, round: 0.02, ridge: 0.05 }, ...mixes(HELICOPTER_ALGORITHMS),
});

const GOLD = '#c9b063';
const cornerCut = (): Draft => ({
  ...helicopter(), name: 'Z Corner-Cut Helicopter Cube', kind: 'Edge turning',
  about: 'A Helicopter Cube with its eight corners cut off: a cuboctahedron of six squares and eight triangles, all of the triangles golden. It turns like the whole cube, by half turns and to the stops between them.',
  body: [...FACES.map(({ n }, i): Face => ({ s: plane(n, 1), color: i })), ...CORNERS.map((c): Face => ({ s: plane(at(c), 2 / S3), color: 6 }))],
  colors: [ORANGE, RED, YELLOW, WHITE, GREEN, BLUE, GOLD],
});

// --- Curvy Copters. ---

/** MF8's cubes: how far out the tip of every cone is and how fast it opens. The 3x3 leaves a small square in the middle of each face, on the III the cones cross there. */
export const CURVY_33 = { tip: 0.541, slope: 0.352, centre: 0.55 };
export const CURVY_3 = { tip: -0.332, slope: 1.093 };
const CURVY_LOOK: Look = { ...STICKERS, border: 0.036, corner: 0.03, round: 0.018, ridge: 0.045 };

const curvy33 = (): Draft => {
  const cut = (a: Vec3) => tipped(a, CURVY_33.tip, CURVY_33.slope);
  const centre = (n: Vec3) => plane(n, CURVY_33.centre);
  const round = (n: Vec3) => EDGES.map((e, i) => [at(e), i] as const).filter(([a]) => dot(a, n) > 0.5);
  return {
    ...CUBE, name: 'mf8 3×3 Curvy Copter', kind: 'Edge + face turns', meta: 'mf8', example: "UF R UF R'",
    about: 'A Curvy Copter that is a 3×3×3 as well: the twelve edges turn by 180 degrees and the six faces by 90 degrees. The cuts stop just short of the middles of the faces, where a small square stays. Edges also stop where only some cuts line up; until they are back the faces beside them are locked.',
    cuts: [...cutsOf(...edgeCones(cut)), ...FACES.map(({ n }): Cut => ({ s: centre(n), within: round(n).map(([, i]) => [i, -1] as const) }))],
    grips: [
      ...edgeGrips(cut),
      ...FACES.map(({ name, label, n }) => grip(name, `${label} face`, 'Faces', n, [[anyOf(...round(n).map(([a]) => [cut(a), 1] as const), [centre(n), 1]), 1]], 90, 2)),
    ],
    look: CURVY_LOOK, ...mixes(FACED_ALGORITHMS, 6, 24),
  };
};

const curvy3 = (): Draft => {
  const cut = (a: Vec3) => tipped(a, CURVY_3.tip, CURVY_3.slope);
  return {
    ...CUBE, name: 'mf8 Curvy Copter III', kind: 'Edge turning', meta: 'mf8', example: 'UF UR UF UR',
    about: 'The third Curvy Copter cuts deeper: the arcs of opposite edges cross in the middle of a face and leave a small square there, with four lenses round it. All twelve edges turn by 180 degrees and to the stops between, where the shape is lost.',
    cuts: cutsOf(...edgeCones(cut)), grips: edgeGrips(cut), look: { ...CURVY_LOOK, border: 0.03, corner: 0.025 }, ...mixes(COPTER_ALGORITHMS),
  };
};

/** The 2x2 Curvy Chop: how fast the cones open, and how far below the middle the cube is cut off. */
export const CHOP = { slope: 0.5, low: 0.07 };
const TURN_Y: Mat3 = axisAngleMat3(Y, 90 * D);
const chop = (): Draft => {
  const cut = (a: Vec3) => curvy(a, CHOP.slope);
  const [tops, sides] = [EDGES.slice(0, 4), EDGES.slice(4, 8)].map((es) => es.map((e) => cut(at(e))));
  const turning = (p: Vec3) => tops.some((s) => gap(s, p) > 0);
  // The lines moulded into the underside: circles through the points where the cones cross the top.
  const near = FACES.slice(2).map(({ n }) => cylinder(scale(n, 1.864), Y, 1.864));
  const next = [[0, 2], [0, 3], [1, 2], [1, 3]].map(([i, k]) => [i, k, cylinder(scale(add(FACES[i + 2].n, FACES[k + 2].n), 2.121), Y, 2.146)] as const);
  return {
    ...CUBE, name: 'WitEden + SMAZ 2×2 Curvy Chop', kind: 'Edge turning', meta: 'WitEden + SMAZ', example: 'UF UR UF UR',
    about: 'The upper half of a Curvy Copter. Only the four edges round the white side turn, by 180 degrees and to the stops between them. Everything below them is one solid base; the petals on its underside are only lines.',
    body: FACES.map(({ n }, i): Face => ({ s: plane(n, i === 1 ? CHOP.low : 1), color: i })), group: groupOf([TURN_Y]),
    cuts: [...cutsOf(...tops), ...sides.map((s): Cut => ({ s, where: turning }))], grips: edgeGrips(cut, EDGES.slice(0, 4)), swaps: true,
    ink: [
      ...[0, 2, 3, 4, 5].map((face): InkCell => ({ face, sides: [] })),
      ...near.map((s, i): InkCell => ({ face: 1, sides: [[s, -1], ...near.filter((_, k) => k >> 1 !== i >> 1).map((o) => [o, 1] as const)] })),
      ...next.flatMap(([i, k, s]): InkCell[] => [{ face: 1, sides: [[near[i], -1], [near[k], -1], [s, 1]] }, { face: 1, sides: [[s, -1]] }]),
    ],
    views: { ...CUBE_VIEWS, face: { dir: Y, up: neg(Z) } }, look: { ...CURVY_LOOK, border: 0.044, corner: 0.035 }, ...JUMBLES, scramble: 24,
  };
};

/** How fast the cones of Manish's puzzles open, and the prism's distance from its middle to its sides; its ends are 1 away. */
export const MANISH = { cubo: 1.045, hexa: 1.045, side: 1.4 };
const CUBO_COLORS = [WHITE, '#dfd343', '#138a4a', '#1350a6', '#b32534', '#e0661c', '#5b2ca8', '#a8abae', '#e9d49c', '#8cc63f', '#f5b51c', '#63bfe8', '#f56fb8', '#5a2550'];

const cubo = (): Draft => {
  const cut = (a: Vec3) => curvy(a, MANISH.cubo);
  const index = (v: Vec3) => EDGES.findIndex((e) => dot(at(e), v) > 1.99);
  /** Splits every wing of the Curvy Copter: the cone of an edge, turned by the first jumbling angle. */
  const inner: Cut[] = FACES.flatMap(({ n }) =>
    CORNERS.map(at).filter((c) => dot(c, n) > 0).map((c): Cut => {
      const q: Vec3 = [c[0] - n[0], c[1] - n[1], c[2] - n[2]];
      const sides = [X, Y, Z].filter((u) => !dot(u, n)).map((u) => scale(u, dot(u, c)));
      const near = sides.map((u) => index([n[0] + u[0], n[1] + u[1], n[2] + u[2]]));
      return { s: cut([4 * n[0] - q[0], 4 * n[1] - q[1], 4 * n[2] - q[2]]), within: [[near[0], 1], [near[1], 1], [index(q), -1]] };
    }),
  );
  return {
    ...CUBE, name: 'Manish Cubo-Copter Plus', kind: 'Edge turning', meta: "Calvin's Puzzle", example: 'UF UR UF UR',
    about: 'A Curvy Copter Plus with its corners cut off, so that fourteen sides carry fourteen colours. The twelve axes point at the corners of the solid. Each turns by 180 degrees and to the stops between; the extra cuts are those the pieces need to pass each other there.',
    body: [...FACES.map(({ n }, i): Face => ({ s: plane(n, 1), color: i })), ...CORNERS.map((c, i): Face => ({ s: plane(at(c), 2 / S3), color: 6 + i }))],
    colors: CUBO_COLORS, cuts: [...cutsOf(...edgeCones(cut)), ...inner], grips: edgeGrips(cut), look: { ...CURVY_LOOK, border: 0.03, corner: 0.025, round: 0.014, ridge: 0.03 }, ...mixes(CUBO_ALGORITHMS),
  };
};

/** The sides of the prism from the right one on, anticlockwise seen from above. */
const HEXA_SIDES = [['#c8323c', 90], ['#8a4fc0', 30], ['#1c8a45', -30], [ORANGE, -90], ['#ff8fc4', -150], ['#2a86dc', 150]] as const;
const hexacopter = (): Draft => {
  const cut = (a: Vec3) => curvy(a, MANISH.hexa);
  return {
    ...CUBE, name: 'Manish Hexacopter', kind: 'Hexagonal prism', meta: "Calvin's Puzzle", example: 'DF UB UF DF',
    about: 'The twelve axes of a Curvy Copter in a hexagonal prism. No axis goes through the middle of an edge of the solid, so every turn, even a half turn, changes the shape.',
    body: [{ s: plane(Y, 1), color: 0 }, { s: plane(neg(Y), 1), color: 1 }, ...HEXA_SIDES.map(([, az], i): Face => ({ s: plane([Math.sin(az * D), 0, Math.cos(az * D)], MANISH.side), color: 2 + i }))],
    colors: [WHITE, YELLOW, ...HEXA_SIDES.map(([c]) => c)], group: groupOf([axisAngleMat3(X, Math.PI), axisAngleMat3(Y, Math.PI)]),
    cuts: cutsOf(...edgeCones(cut)), grips: edgeGrips(cut),
    views: { corner: { dir: [0.35, 0.75, 1], up: Y }, face: { dir: Y, up: neg(X) }, edge: { dir: Z, up: Y } },
    look: { ...CURVY_LOOK, border: 0.05, corner: 0.035, round: 0.02, ridge: 0.05 }, ...mixes(HEXACOPTER_ALGORITHMS, 8, 0),
  };
};

// --- LanLan's Clover Octahedron: two discs on every edge. ---

/**
 * Its axes point along (2, 1, 0) and the like, so that three neighbours of a disc are equally far from it. The cuts round them start at `tip`
 * with this slope and grow steeper by this power, so that all discs of a corner run into the corner itself. Fitted to the outlines of the
 * stickers on a face flattened from three photos (0.9 px of 580 off on average).
 */
export const OCTA = { tip: 0.529, slope: 0.048, power: 3.85 };
const discCut = (a: Vec3): Surf => {
  const { tip, slope, power } = OCTA;
  const [corner, up] = [1 / Math.sqrt(5), 2 / Math.sqrt(5)];
  const bend = up - tip - slope * corner;
  const line = Array.from({ length: 29 }, (_, i): [number, number] => [(corner * i) / 28, tip + (slope * corner * i) / 28 + bend * (i / 28) ** power]);
  return { kind: 'lathe', a: normalize(a), line: [...line, [2 * corner, up + corner * (slope + (power * bend) / corner)]], by: 0 };
};
const OCTA_AXES = ([['U', 'D'], ['F', 'B'], ['R', 'L']] as const).flatMap((pair, i, all) => pair.flatMap((a) => all.filter((_, j) => j !== i).flat().map((b) => ({ name: a.toLowerCase() + b, a: at(a), b: at(b), text: `${word(a)} corner, towards the ${word(b)}` }))));
const octahedron = (): Draft => {
  const cut = discCut;
  const axes = OCTA_AXES.map((x) => ({ ...x, n: [2 * x.a[0] + x.b[0], 2 * x.a[1] + x.b[1], 2 * x.a[2] + x.b[2]] as Vec3 }));
  const colors: Record<(typeof CORNERS)[number], string> = { UFL: '#ffe11a', UFR: '#aeb0ba', DFR: '#0f6fd0', DFL: '#ff7a3a', DBR: '#f8f8f6', UBR: '#1fa24a', UBL: '#d8263a', DBL: '#7a3aa8' };
  return {
    ...CUBE, name: 'LanLan Clover Octahedron', kind: 'Octahedron', meta: 'LanLan', example: 'uL+ rU+ rF2- uL+',
    about: 'Every corner of the octahedron has four discs, one on each of its edges, twenty-four in all. Three of the discs round one stand equally far from it: turned until two of them trade places it stops, by 96.4 or 131.8 degrees, and there is no plain turn. Capital letters name sides, small ones the corner a disc belongs to.',
    body: CORNERS.map((c, i): Face => ({ s: plane(at(c), 1 / S3), color: i })), colors: CORNERS.map((c) => colors[c]),
    cuts: cutsOf(...axes.map(({ n }) => cut(n))), grips: axes.map(({ name, text, n, a }) => grip(name, `disc at the ${text}`, `${word(FACES.find((f) => dot(f.n, a) > 0.5)!.name)} corner`, n, [[cut(n), 1]], 0)),
    views: { corner: { dir: [0.5, 0.42, 1], up: Y }, face: { dir: [1, 1, 1], up: Y }, edge: { dir: [1, 0, 1], up: Y } },
    look: { ...STICKERS, border: 0.034, corner: 0.022, round: 0.012, ridge: 0.028 }, ...mixes(DISC_ALGORITHMS, 10, 0),
  };
};

// --- The Scopperil. ---

/** Its outer cuts are this far from the centre; the solid's twelve rhombi are √½ away, its small triangles where three outer cuts would meet a corner. */
export const SCOPPERIL = { cut: 0.3 };
/** One colour for every eighth. The photos show the first five; the others are guesses. */
const EIGHTHS = { UFL: '#ffe01c', UFR: '#e02a32', UBL: '#ff7a14', UBR: '#5a2a7c', DFR: '#17964a', DFL: '#1667d9', DBL: '#f6f6f3', DBR: '#f58ac0' } as const;
const scopperil = (): Draft => {
  const names = Object.keys(EIGHTHS) as (keyof typeof EIGHTHS)[];
  const zero = [X, Y, Z].map((n) => plane(n, 0));
  const { cut } = SCOPPERIL;
  const faces = [...EDGES.map((e) => ({ v: at(e), s: plane(at(e), 1 / S2) })), ...CORNERS.map((c) => ({ v: at(c), s: plane(at(c), (1 + cut) / S3) }))];
  /** The eighths a face reaches into, told apart by the planes it is not leaning to. */
  const split = ({ v }: { v: Vec3 }): Omit<InkCell, 'face'>[] =>
    names.flatMap((e, color) => {
      const q = at(e);
      return v.some((x, i) => x !== 0 && x !== q[i]) ? [] : [{ color, sides: v.flatMap((x, i) => (x === 0 ? [[zero[i], q[i] as 1 | -1] as const] : [])) }];
    });
  return {
    ...CUBE, name: 'LanLan Scopperil', kind: '4×4×4', meta: 'LanLan', example: "U R' 2F2",
    about: 'A 4×4×4 in the shape of a rhombic dodecahedron with eight of its corners cut off. Every eighth of it has a colour of its own, which all eight parts of the solid share. A quarter turn of any layer changes the shape.',
    body: faces.map((f): Face => ({ s: f.s, color: split(f)[0].color! })), colors: names.map((n) => EIGHTHS[n]),
    ink: faces.flatMap((f, face) => split(f).map((c): InkCell => ({ face, ...c }))),
    cuts: cutsOf(...FACES.map(({ n }) => plane(n, cut)), ...zero),
    grips: FACES.flatMap(({ name, label, n }) => [
      grip(name, `${label} layer`, 'Faces', n, [[plane(n, cut), 1]], 90, 2),
      grip(`2${name}`, `slice beside the ${label}`, 'Slices', n, [[plane(n, 0), 1], [plane(n, cut), -1]], 90, 1),
    ]),
    group: CUBE_GROUP, views: { corner: { dir: [0.3, 1, 0.45], up: neg(Z) }, face: { dir: Y, up: neg(Z) }, edge: { dir: [0, 1, 1], up: Y } },
    look: { ...STICKERS, border: 0.036, corner: 0.02, round: 0.014, ridge: 0.03 }, shifts: true, scramble: 40,
  };
};

// --- YuXin's Corner Helicopter 2x2. ---

/** Tip and slope of the cones round the corners and round the edges. */
export const YUXIN = { corner: { tip: 0.297, slope: 1.49 }, edge: { tip: 0.1, slope: 2.02 } };
const cornerHelicopter = (): Draft => {
  const corner = (c: Vec3) => tipped(c, YUXIN.corner.tip, YUXIN.corner.slope);
  const edge = (a: Vec3) => tipped(a, YUXIN.edge.tip, YUXIN.edge.slope);
  return {
    ...CUBE, name: 'YuXin Corner Helicopter 2×2', kind: '2×2 + corner + edge turns', meta: 'YuXin', example: "UFR U UF UFR'",
    about: 'Designed by Grant Andersen. Its halves turn by 90 degrees like those of a 2×2×2, its corners by 120 degrees and its edges by 180 degrees, so that twenty-six layers move. Every turn is possible at any time.',
    colors: COLORS, cuts: cutsOf(...[X, Y, Z].map((n) => plane(n, 0)), ...CORNERS.map((c) => corner(at(c))), ...edgeCones(edge)),
    grips: [
      ...FACES.map(({ name, label, n }) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 0)),
      ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[corner(at(c)), 1]], 120, 1)),
      ...edgeGrips(edge, EDGES, 'Edges', 2),
    ],
    look: { ...PLAIN, through: true, round: 0.024, inner: 0.016 }, scramble: 40,
  };
};

export const COPTERS: Family = {
  'z-helicopter-cube': helicopter,
  'z-corner-cut-helicopter-cube': cornerCut,
  'yuxin-corner-helicopter-2x2': cornerHelicopter,
  'mf8-3x3-curvy-copter': curvy33,
  'mf8-curvy-copter-iii': curvy3,
  'lanlan-clover-octahedron-cube': octahedron,
  'smaz-2x2-curvy-chop-cube': chop,
  'manish-cubo-copter-plus': cubo,
  'manish-hexacopter': hexacopter,
  'lanlan-scopperil': scopperil,
};

