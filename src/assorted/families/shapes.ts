/** 3x3x3 mechanisms in other bodies, and two pentagons: Armadillo, Ziina Twisty, 7-Axis, Pentagram Cube. */

import { type Vec3, add, axisAngleMat3, cross, normalize, scale } from '../../puzzle/vec';
import { BLACK, CUBE_GROUP, D, type Draft, EDGES, FACES, type Family, PLAIN, STICKERS, WHITE, X, Y, Z, aim, at, cutsOf, grip, groupOf, layers, neg } from '../kit';
import type { Face, Grip, InkCell } from '../spec';
import { type Surf, ball, cylinder, plane, twist } from '../surface';

// --- Armadillo: twelve ridges, one along every edge of the cube, in twelve colours. ---

/** What the photos settled. Armadillo: every ridge is an arc of the radius `ridge` round the centre, its two sides are balls whose centres lie `lean` beside the arc's plane; the arms of the clear crosses stand `lid` high and are twice `arm` wide. */
export const SIZES = {
  'armadillo-cube': { ridge: 1.45, lean: 0.95, layer: 0.42, lid: 1.03, arm: 0.085 },
  'ziina-twisty-3x3': { layer: 0.315 },
  /** Distances of sides and ends and the radii of their domes; the cuts under the sides and the ends. */
  'shengshou-7-axis-3x3-cube': { side: 1.0, round: 2.78, end: 0.745, dome: 10.9, deep: 0.55, level: 0.248 },
  /** Corner radius, half the thickness, the cuts; the arcs beside the white star: circles of the radius `arc`, their centres `aside` beyond or before a cut. */
  'lanlan-five-star': { reach: 1.25, thick: 0.317, cut: 0.395, arc: 0.45, aside: 0.4 },
};
const ridgeS: Record<string, string> = { UF: '#2a35c9', UR: '#e3e021', FR: '#e8241f', UL: '#e83fa0', UB: '#7cc93a', FL: '#0f8a55', DF: '#f2f2ef', BR: '#2b87d3', DR: '#3fbfae', DB: '#4b2a86', DL: '#b3122d', BL: '#232326' };
const CLEAR = '#c3c8cb';

const armadillo = (): Draft => {
  const { ridge, lean, layer, lid, arm } = SIZES['armadillo-cube'];
  const colors = [...EDGES.map((e) => ridgeS[e]), CLEAR];
  const ridges = EDGES.flatMap((e, i): Face[] => {
    const out = normalize(at(e));
    const along = [X, Y, Z][at(e).findIndex((x) => x === 0)];
    const side = cross(along, out);
    const own = (s: Surf): Face => ({ s, color: i, part: i });
    const r = Math.hypot(ridge, lean);
    return [own(ball(scale(side, lean), r)), own(ball(scale(side, -lean), r)), ...[along, neg(along)].map((n) => own(plane(n, ridge / Math.sqrt(3)))), own(plane(neg(out), 0.3))];
  });
  // A clear cross in the valleys of every face, on the centre piece.
  const crosses = [X, Y, Z].flatMap((n, k): Face[] => {
    const [u, w] = [X, Y, Z].filter((v) => v !== n);
    return [1, -1].flatMap((s, j): Face[] => {
      const [along, across] = [normalize(add(u, scale(w, s))), normalize(add(u, scale(w, -s)))];
      const walls: [Vec3, number][] = [[n, lid], [across, arm], [u, layer - 0.012], [w, layer - 0.012], [along, layer * Math.SQRT2 - 0.09]];
      return walls.flatMap(([v, d]) => [v, neg(v)].map((q): Face => ({ s: plane(q, d), color: 12, part: 12 + 2 * k + j })));
    });
  });
  return {
    name: 'Armadillo Cube', kind: '3x3x3', meta: 'Armadillo', example: "R U R' U'", about: 'A 3×3×3 with a ridge along each of its twelve edges, every ridge in a colour of its own, and a clear cross over the four colours of each centre.',
    body: [...ridges, ...crosses], colors, cuts: cutsOf(...FACES.map(({ n }) => plane(n, layer))), grips: layers((n) => plane(n, layer)), group: CUBE_GROUP, scramble: 25,
    views: { corner: { dir: aim(45, 35), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(45), up: Y } }, look: { ...PLAIN, round: 0.035, ridge: 0.06, inner: 0.03 },
  };
};

// --- Ziina Twisty: the cube twisted by a quarter turn from top to bottom. ---

const twisty = (cut = SIZES['ziina-twisty-3x3'].layer): Draft => ({
  name: 'Twisty 3×3', kind: '3x3x3', meta: 'Ziina', example: "R U R' U'", about: 'A 3×3×3 twisted by a quarter turn between top and bottom. The pieces of a layer all differ, so every turn of a side changes the shape.', shifts: true,
  body: [{ s: plane(Y, 1), color: 0 }, { s: plane(neg(Y), 1), color: 1 }, ...([[X, Z], [neg(X), neg(Z)], [neg(Z), X], [Z, neg(X)]] as const).map(([x, z], i): Face => ({ s: twist(x, z), color: 2 + i }))],
  colors: ['#ffe011', WHITE, '#ff8c12', '#d9222f', '#38b2f0', '#1fc41f'],
  cuts: cutsOf(...FACES.map(({ n }) => plane(n, cut))), grips: layers((n) => plane(n, cut)), group: groupOf([axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 180 * D)]), scramble: 25,
  views: { corner: { dir: aim(24, 22), up: Y }, face: { dir: aim(45), up: Y }, edge: { dir: Z, up: Y } }, look: PLAIN,
});

// --- ShengShou 7-Axis: a pillowed pentagonal prism of three layers. ---

const SIDES: readonly { name: string; label: string; n: Vec3; color: string }[] = [
  { name: 'F', label: 'front', n: aim(0), color: '#f0322c' }, { name: 'R', label: 'right', n: aim(72), color: '#7b2fa0' }, { name: 'BR', label: 'back right', n: aim(144), color: '#ff7a14' },
  { name: 'BL', label: 'back left', n: aim(216), color: '#2f8fe6' }, { name: 'L', label: 'left', n: aim(288), color: '#12c21c' },
];
const ENDS = [{ name: 'U', label: 'top', n: Y }, { name: 'D', label: 'bottom', n: neg(Y) }];
const sevenAxis = (): Draft => {
  const { side, round, end, dome, deep, level } = SIZES['shengshou-7-axis-3x3-cube'];
  const domed = (n: Vec3, d: number, r: number): Surf => ball(scale(n, d - r), r);
  return {
    name: '7-Axis 3×3', kind: 'Prism', meta: 'ShengShou', example: 'U F2 R2 U2', about: 'A pillowed pentagonal prism of three layers. The two pentagons turn by fifths, the five sides by halves.',
    body: [...ENDS.map(({ n }, i): Face => ({ s: domed(n, end, dome), color: i })), ...SIDES.map(({ n }, i): Face => ({ s: domed(n, side, round), color: 2 + i }))],
    colors: [WHITE, '#ffe011', ...SIDES.map((s) => s.color)],
    cuts: cutsOf(...ENDS.map(({ n }) => plane(n, level)), ...SIDES.map(({ n }) => plane(n, deep))),
    grips: [
      ...ENDS.map(({ name, label, n }) => grip(name, `${label} pentagon`, 'Pentagons', n, [[plane(n, level), 1]], 72, 2)),
      grip('E', 'middle layer, turning like the bottom', 'Middle layer', neg(Y), [[plane(Y, level), -1], [plane(neg(Y), level), -1]], 72, 1),
      ...SIDES.map(({ name, label, n }) => grip(name, `${label} side`, 'Sides', n, [[plane(n, deep), 1]], 180, 2)),
    ],
    group: groupOf([axisAngleMat3(Y, 72 * D), axisAngleMat3(Z, 180 * D)]), views: { corner: { dir: aim(36, 32), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(36), up: Y } }, look: PLAIN, scramble: 30,
  };
};

// --- LanLan Pentagram Cube: a flat pentagon cut along its five diagonals. ---

const tilt = (k: number): Vec3 => [Math.sin(72 * k * D), Math.cos(72 * k * D), 0];
const TIPS = [['U', 'top'], ['R', 'right'], ['DR', 'lower right'], ['DL', 'lower left'], ['L', 'left']] as const;
const pentagram = (): Draft => {
  const { reach, thick, cut, arc: round, aside } = SIZES['lanlan-five-star'];
  const diagonals = TIPS.map((_, k) => plane(tilt(k), cut));
  const arc = (k: number, d: number) => cylinder(scale(tilt(k), cut + d), Z, round);
  const front = (face: number): InkCell[] => [
    ...TIPS.flatMap((_, k): InkCell[] => [
      { face, color: k, sides: [[diagonals[k], 1], [diagonals[(k + 1) % 5], -1], [diagonals[(k + 4) % 5], -1], [arc(k, -aside), 1]] },
      { face, color: k, sides: [[diagonals[k], 1], [diagonals[(k + 1) % 5], 1]] },
    ]),
    { face, color: 5, sides: TIPS.flatMap((_, k) => [[diagonals[k], -1], [arc(k, aside), 1]] as const) },
  ];
  const grips: Grip[] = TIPS.map(([name, label], k) => grip(name, `${label} point`, 'Points', tilt(k), [[diagonals[k], 1]], 180, 1));
  return {
    name: 'Pentagram Cube', kind: 'Pentagon', meta: 'LanLan', example: 'U DR L', about: 'A flat pentagon cut along its five diagonals round a fixed star. Every point flips over with the two sides beside it.',
    body: [{ s: plane(Z, thick), color: 5 }, { s: plane(neg(Z), thick), color: 5 }, ...TIPS.map((_, k): Face => ({ s: plane(tilt(k + 0.5), reach * Math.cos(36 * D)), color: k }))],
    colors: ['#ff7a14', '#2aa84a', '#e2333c', '#f3e52b', '#1c5ed6', WHITE], ink: [...front(0), ...front(1), ...TIPS.map((_, k): InkCell => ({ face: 2 + k, color: k, sides: [] }))],
    cuts: cutsOf(...diagonals), grips, group: groupOf([axisAngleMat3(Z, 72 * D), axisAngleMat3(Y, 180 * D)]),
    views: { corner: { dir: aim(28, 16), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(90), up: Y } }, look: { ...STICKERS, plastic: BLACK, border: 0.046, corner: 0.03, round: 0.03 }, scramble: 20,
  };
};

export const SHAPES: Family = {
  'armadillo-cube': armadillo,
  'ziina-twisty-3x3': () => twisty(),
  'shengshou-7-axis-3x3-cube': sevenAxis,
  'lanlan-five-star': pentagram,
};
