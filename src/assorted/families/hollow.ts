/**
 * Hollow puzzles. DaYan's 12-Axis Puzzle Ball: six bands along the great circles through the middles and the corners of a cube's
 * faces, each between two parallel cuts. DaYan's Hydrangea: the cuts of a Dino Cube, its corners left open. LimCube's Void Star
 * Wheel: Calvin's wheels on a dodecahedron, with nothing in their middles.
 */

import { BALL_ALGORITHMS } from '../algorithms';
import { type Mat3, type Vec3, axisAngleMat3, cross, dot, mat3Vec, normalize, scale } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, COLORS, CORNERS, CUBE, CUBE_GROUP, D, EDGES, FACES, at, cutsOf, grip, groupOf, word } from '../kit';
import type { Cut, Face } from '../spec';
import { type Surf, allOf, ball, cone, cylinder, gap, plane } from '../surface';

/** The ball, its radius 1: half the width of a band, how thick the shell is, and the frames of the open triangles: how wide, and how far below the outside. */
export const BALL_SIZES = { band: 0.162, thick: 0.15, frame: 0.02, sunk: 0.05 };

const PLASTIC = COLORS.length;
/** The face of the cube a direction is nearest to. */
const faceOf = (p: Vec3): number => FACES.reduce((best, { n }, i) => (dot(n, p) > dot(FACES[best].n, p) ? i : best), 0);

const puzzleBall = (): Draft => {
  const { band, thick, frame, sunk } = BALL_SIZES;
  const axes = EDGES.map((e) => normalize(at(e)));
  // The three bands round one open triangle, and the same turned everywhere.
  const round: Vec3[] = [[1, -1, 0], [0, 1, -1], [0, 1, 1]];
  const windows = CUBE_GROUP.map((m) => round.map((n) => mat3Vec(m, n)));
  const beyond = (n: readonly Vec3[], d: number) => n.map((v) => [plane(v, d), 1] as const);
  return {
    ...CUBE, name: 'DaYan 12-Axis Puzzle Ball', kind: 'Ball', meta: 'DaYan', example: 'UF UR UF UR',
    about: 'A hollow ball of six bands that cross at six squares and eight six-pointed stars, with 24 open triangles between them. Twelve caps turn, each round the middle of one edge of an imagined cube: half a turn always fits, and there are stops in between where only some of the cuts line up. This is version 2 of five, with black crossings.',
    body: [{ s: ball([0, 0, 0], 1), color: PLASTIC }], colors: [...COLORS, BLACK],
    holes: [ball([0, 0, 0], 1 - thick), ...windows.map((w) => allOf(...beyond(w, band + frame))), ...windows.map((w) => allOf(...beyond(w, band), [ball([0, 0, 0], 1 - sunk), 1]))],
    cuts: cutsOf(...axes.map((n) => plane(n, band))),
    dye: (p) => {
      const over = axes.filter((n) => dot(n, p) > 0 && dot(n, p) < band).length;
      const face = faceOf(p);
      if (!over) return face;
      // From the middle of a face to a corner a band has the face's colour; from corner to corner it is black.
      const [a, b] = p.map(Math.abs).sort((x, y) => y - x);
      return over === 1 && a - b > Math.SQRT2 * band ? face : PLASTIC;
    },
    grips: EDGES.map((e, i) => grip(e, `cap round the ${word(e)} edge`, 'Caps', axes[i], [[plane(axes[i], band), 1]], 180)),
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.012, ridge: 0.012, inner: 0.01, skin: 'paint' }, jumbles: true, scramble: 0, walk: 16, algorithms: BALL_ALGORITHMS, rounds: 9,
  };
};

/** The Hydrangea, its radius 1: how thick the petals are, the hole in a petal, and the bar across it. */
export const PETAL_SIZES = { thick: 0.17, hole: 0.22, bar: 0.065, barAt: 0.92 };

const hydrangea = (): Draft => {
  const { thick, hole, bar, barAt } = PETAL_SIZES;
  const [cut, axes] = [1 / Math.sqrt(3), CORNERS.map((c) => normalize(at(c)))];
  return {
    ...CUBE, name: 'DaYan Hydrangea', kind: 'Ball', meta: 'DaYan', example: "UFR UFL UFR' UFL'",
    about: 'A hollow Dino Cube in the shape of a ball. Twelve petals reach from the middle of one side to the middle of the next, and three of them turn together round each of the eight open corners. Every petal carries two of the six colours.',
    body: [{ s: ball([0, 0, 0], 1), color: 0 }], colors: COLORS,
    ink: FACES.map(({ n }, i) => ({ face: 0, color: i, sides: FACES.filter((f) => Math.abs(dot(f.n, n)) < 0.5).map((f) => [plane([n[0] - f.n[0], n[1] - f.n[1], n[2] - f.n[2]], 0), 1] as const) })),
    holes: [
      ball([0, 0, 0], 1 - thick),
      ...EDGES.map((e) => {
        const out = normalize(at(e));
        const across = [...e].map((c) => at(c)).reduce((a, b) => cross(a, b));
        return allOf([plane(out, 0), 1], [cylinder([0, 0, 0], out, hole), -1], [cylinder(scale(out, barAt), across, bar), 1]);
      }),
    ],
    cuts: cutsOf(...axes.map((n) => plane(n, cut))),
    empty: (p) => axes.filter((n) => dot(n, p) > cut).length < 2,
    grips: CORNERS.map((c, i) => grip(c, `${word(c)} corner`, 'Corners', axes[i], [[plane(axes[i], cut), 1]], 120)),
    look: { plastic: BLACK, border: 0.1, brim: 0.03, corner: 0.01, round: 0.03, ridge: 0.03, inner: 0.02 }, scramble: 30,
  };
};

const ring = (az: number, s: 1 | -1): Vec3 => [(2 / Math.sqrt(5)) * Math.sin(az * D), s / Math.sqrt(5), (2 / Math.sqrt(5)) * Math.cos(az * D)];
/** The Megaminx's names. */
export const DODECA: ReadonlyArray<{ readonly name: string; readonly n: Vec3; readonly color: string }> = [
  { name: 'U', n: [0, 1, 0], color: '#ffc31a' },
  { name: 'F', n: ring(0, 1), color: '#43ab13' },
  { name: 'R', n: ring(72, 1), color: '#fb4a10' },
  { name: 'BR', n: ring(144, 1), color: '#d2203a' },
  { name: 'BL', n: ring(216, 1), color: '#7a3fb0' },
  { name: 'L', n: ring(288, 1), color: '#17428f' },
  { name: 'D', n: [0, -1, 0], color: '#26282c' },
  { name: 'DR', n: ring(36, -1), color: '#87898c' },
  { name: 'DBR', n: ring(108, -1), color: '#38a9e8' },
  { name: 'B', n: ring(180, -1), color: '#8a5a33' },
  { name: 'DBL', n: ring(252, -1), color: '#a4d84a' },
  { name: 'DL', n: ring(324, -1), color: '#f774ae' },
];
export const DODECA_GROUP = groupOf([axisAngleMat3([0, 1, 0], 72 * D), axisAngleMat3(DODECA[1].n, 72 * D)]);
/** The twenty corners by the three faces that meet there, and where they are on a dodecahedron whose faces are 1 from its middle. */
export const DODECA_CORNERS = DODECA.flatMap((a, i) => DODECA.slice(i + 1).flatMap((b, j) => DODECA.slice(i + j + 2).flatMap((c) => {
  if ([[a, b], [a, c], [b, c]].some(([p, q]) => dot(p.n, q.n) < 0.4)) return [];
  const v: Vec3 = [a.n[0] + b.n[0] + c.n[0], a.n[1] + b.n[1] + c.n[1], a.n[2] + b.n[2] + c.n[2]];
  return [{ name: [a, b, c].map((f) => f.name).join('-'), p: scale(v, 1 / dot(v, a.n)) }];
})));

/** The Void Star Wheel, its faces 1 from the middle: the cone round a corner in degrees, where a wheel ends on its face, and the notch of a heart. */
export const HEART_SIZES = { half: 21.2, rim: 0.605, notch: 0.03, notchAt: 0.585 };

const starWheel = (): Draft => {
  const { half, rim: edge, notch, notchAt } = HEART_SIZES;
  const corners = DODECA_CORNERS.map(({ p }) => normalize(p));
  const nearest = Math.max(...corners.slice(1).map((c) => dot(c, corners[0])));
  /** Round a corner: a cone, flat where it meets those round the next corners. */
  const capAt = (c: Vec3, m?: Mat3): Surf => {
    const turn = (v: Vec3) => (m ? mat3Vec(m, v) : v);
    return allOf([cone(turn(c), half), -1], ...corners.filter((q) => dot(q, c) > nearest - 1e-6 && q !== c).map((q) => [plane(turn([q[0] - c[0], q[1] - c[1], q[2] - c[2]]), 0), -1] as const));
  };
  const rim = (n: Vec3): Surf => cone(n, Math.atan(edge) / D);
  const spin = (n: Vec3, k: number): Mat3 => axisAngleMat3(n, -k * 36 * D);
  const rims: Cut[] = DODECA.map(({ n }) => ({ s: rim(n) }));
  const zero = DODECA.map(({ n }) => corners.reduce((a, b) => (dot(b, n) > dot(a, n) + 1e-6 ? b : a)));
  const wheels = DODECA.flatMap(({ n }, f) => Array.from({ length: 10 }, (_, k): Cut => ({ s: capAt(zero[f], spin(n, k)), within: [[f, -1]] })));
  const outside = (p: Vec3) => DODECA.every(({ n }) => gap(rim(n), p) > 0);
  const body: Face[] = DODECA.map(({ n }, i) => ({
    s: plane(n, 1), color: i,
    // The notch of every heart lies halfway between two of the balls, against the rim.
    trim: Array.from({ length: 10 }, (_, k) => {
      const v = mat3Vec(axisAngleMat3(n, (18 + 36 * k) * D), zero[i]);
      const out = normalize([v[0] - dot(v, n) * n[0], v[1] - dot(v, n) * n[1], v[2] - dot(v, n) * n[2]]);
      return [cylinder(scale(out, notchAt), n, notch), 1] as const;
    }),
  }));
  return {
    name: 'LimCube Void Star Wheel', kind: 'Dodecahedron', meta: 'LimCube', example: "U-F-R U U-F-R' U'",
    about: 'A dodecahedron with a ring of ten hearts on every face, round a hole one can look through. The twelve rings turn, and so do the twenty corners. A ring stops every 36 degrees, and in every one of these places the corners beside it can turn: each takes two hearts and a triangle from each of its three rings.',
    body, colors: DODECA.map((f) => f.color), group: DODECA_GROUP,
    views: { corner: { dir: normalize([0.34, 0.62, 1]), up: [0, 1, 0] }, face: { dir: DODECA[1].n, up: [0, 1, 0] }, edge: { dir: normalize([DODECA[0].n[0] + DODECA[1].n[0], DODECA[0].n[1] + DODECA[1].n[1], DODECA[0].n[2] + DODECA[1].n[2]]), up: [0, 1, 0] } },
    cuts: [...rims, ...wheels, ...corners.map((c): Cut => ({ s: capAt(c), where: outside }))],
    empty: (p) => DODECA.some(({ n }, f) => gap(rim(n), p) < 0 && wheels.slice(10 * f, 10 * f + 10).every((c) => gap(c.s, p) > 0)),
    holes: [ball([0, 0, 0], 0.72)],
    grips: [
      ...DODECA_CORNERS.map(({ name }, i) => grip(name, `corner of the ${name.replace(/-/g, ', ')} faces`, 'Corners', corners[i], [[capAt(corners[i]), -1]], 120, 2)),
      ...DODECA.map(({ name, n }) => grip(name, `${name} ring`, 'Rings', n, [[rim(n), -1]], 36, 1)),
    ],
    look: { plastic: '#f1f1ec', border: 0.018, corner: 0.02, round: 0.012, ridge: 0.02 }, crumb: 1e-4, scramble: 60,
  };
};

export const HOLLOW: Family = {
  'dayan-12-axis-puzzle-ball': puzzleBall,
  'dayan-hydrangea': hydrangea,
  'fangshi-limcube-void-star-wheel': starWheel,
};
