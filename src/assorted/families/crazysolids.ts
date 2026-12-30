/**
 * Three dodecahedra and two tetrahedra with circles.
 *
 *   mf8 Crazy Rhomdo Plus: the Rhomdo Plus of src/prisms (six rhombi, six trapezoids, jumbling) with a circle on every side.
 *   mf8 Crazy Pyraminx Crystal: the cuts of a side run through the middles of its neighbours. All circles stay.
 *   mf8 Multi Crazy Pyraminx Crystal: the same with the circles under the pieces, seen through a hole in each.
 *   ShengShou Crazy Magic Tower, Crazy Tower: tetrahedra whose sides turn, as Jing's Pyraminx, with circles that stay; the second
 *     one's axes meet beside its middle, so it changes shape.
 */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { PRISM_GROUP, RHOMDO, RHOMDO_DEPTH, rhomdoSplits } from '../../prisms/specs';
import { RHOMDO_ALGORITHMS } from '../../prisms/algorithms';
import { SILVER, silver } from '../../render/silver';
import { type Draft, type Family, BLACK, D, PLAIN, Y, Z, aim, cutsOf, grip, groupOf, neg } from '../kit';
import type { Cut, Face, Mark } from '../spec';
import { type Part, type Surf, allOf, anyOf, ball, cone, cylinder, plane } from '../surface';
import { axisAngleMat3 } from '../../puzzle/vec';
import { type Turner, ringed, turning } from './crazykit';
import { DODECA, DODECA_GROUP } from './hollow';

/** Sides are 1 from the middle, angles in degrees. Fitted (tools/assorted/groovefit.py) where docs/crazy-shapes.md does not say otherwise. */
export const SOLID_SIZES = {
  rhomdo: { rim: 20.8 },
  /** `pin`: radius of the holes along the axes. */
  crystal: { rim: 22.8, pin: 0.04 },
  /** `lid`: how far the undersides of the outer pieces are from the middle, `inside`: the tops of the ones under them; the windows have the radius `hole` and end `far` from a side's middle, the dots under them the radius `dot` (less a border); both stand `at` from the middle. */
  multi: { rim: 25.5, lid: 0.9, inside: 0.882, far: 0.44, hole: 0.085, dot: 0.078, at: 0.36, pin: 0.05 },
  magicTower: { bend: 0.1, depth: 0.11, rim: 42 },
  /** `shift`: where the middle of the body is, seen from where the axes meet. */
  tower: { depth: 0.11, rim: 40, shift: [0.013, 0.166, 0.145] as readonly number[] },
};

/** One of the plain puzzle's algorithms needs a layer that a circle left behind blocks. */
const CRAZY_RHOMDO_ALGORITHMS = RHOMDO_ALGORITHMS.filter((a) => a !== 'FL- FR2- R FR FL+ FR- FL- FR2- R FR2+ FL+');

const rhomdo = (): Draft => {
  const { rim } = SOLID_SIZES.rhomdo;
  /** The three that turn are a guess: no source names them. */
  const go = (group: string) => group === 'Upper rhombi';
  const sides = RHOMDO.map(({ n, group }): Turner => ({ n, layer: plane(n, RHOMDO_DEPTH), rim, still: !go(group) }));
  return {
    name: 'mf8 Crazy Rhomdo Plus', kind: 'Jumbling dodecahedron', meta: 'Eric Vergo · mf8 · 9 cm', example: 'DR BL2- DR BL2+',
    about: 'The Rhomdo Plus, a dodecahedron of six rhombi and six trapezoids, with a circle on every side. Nine circles stay behind when their sides turn, those of the three upper rhombi go along. Only the rhombi keep the shape, by a half turn; every other turn jumbles.',
    body: RHOMDO.map(({ n }, i) => ({ s: plane(n, 1), color: i })),
    colors: ['#6f51bd', '#f7e3b8', '#a9adb3', '#f0343c', '#8fd06a', '#f07ab4', '#f2c811', '#f5f6f8', '#8cc4f2', '#1f63c8', '#0c8f3f', '#ff7a12'],
    cuts: [...ringed(sides).slice(0, 12), ...rhomdoSplits(), ...ringed(sides).slice(12)],
    grips: RHOMDO.map(({ name, label, n, group }, i) => grip(name, `${label} ${group === 'Trapezoids' ? 'trapezoid' : 'rhombus'}`, group, n, turning(sides[i]), 180)),
    // Upside down the circles that turn would lie where others stay.
    group: PRISM_GROUP.filter((m) => m[4] > 0),
    look: { plastic: BLACK, border: 0.022, corner: 0.018, round: 0.013, ridge: 0.026 },
    views: { corner: { dir: aim(20, 24), up: Y }, face: { dir: RHOMDO[0].n, up: Y }, edge: { dir: aim(0), up: Y } },
    crumb: 3e-4, jumbles: true, algorithms: CRAZY_RHOMDO_ALGORITHMS, rounds: 11, scramble: 12, walk: 32,
  };
};

const CRYSTAL_VIEWS: Draft['views'] = {
  corner: { dir: normalize([0.34, 0.62, 1]), up: Y },
  face: { dir: DODECA[1].n, up: Y },
  edge: { dir: normalize(add(DODECA[0].n, DODECA[1].n)), up: Y },
};
/** The cut under a side runs through the middles of its neighbours. */
const CRYSTAL_CUT = 1 / Math.sqrt(5);

/** Along every axis runs a thin hole. In it one sees the side's colour once more, on the mechanism, which never turns. */
const PIPES = (r: number): Surf[] => DODECA.slice(0, 6).map(({ n }) => cylinder([0, 0, 0], n, r));
const PINS = (r: number, high: number): Mark[] => DODECA.map(({ n }, i) => ({ at: scale(n, high), dir: Math.abs(n[1]) > 0.9 ? Z : Y, half: 0, r: r + 0.01, color: i, core: true }));

const crystal = (): Draft => {
  const { rim, pin } = SOLID_SIZES.crystal;
  const sides = DODECA.map(({ n }): Turner => ({ n, layer: plane(n, CRYSTAL_CUT), rim, still: true }));
  const color: Record<string, string> = { U: '#f7d400', F: '#f8f8f6', R: '#1a4fd0', BR: '#ff7a1a', BL: '#86bd2a', L: '#7a3fb0', D: '#7b8286', DR: '#e0202a', DBR: '#f398cb', B: '#4aa8ea', DBL: '#f5dc98', DL: '#1fa04a' };
  return {
    name: 'mf8 Crazy Pyraminx Crystal', kind: 'Crazy dodecahedron', meta: 'mf8', example: "F R F' R'",
    about: 'A Pyraminx Crystal with a circle on every side: the cuts run through the middles of the sides and divide each circle into ten parts. No circle turns with its side; each part goes along when the neighbour it lies under turns.',
    body: DODECA.map(({ n }, i) => ({ s: plane(n, 1), color: i })), colors: DODECA.map((f) => color[f.name]), group: DODECA_GROUP, views: CRYSTAL_VIEWS,
    holes: PIPES(pin), marks: PINS(pin, 0.9),
    cuts: ringed(sides),
    grips: DODECA.map(({ name, n }, i) => grip(name, `${name} side`, 'Sides', n, turning(sides[i]), 72)),
    look: { plastic: BLACK, border: 0.025, corner: 0.018, round: 0.014, ridge: 0.025 }, scramble: 60,
  };
};

const multi = (): Draft => {
  const { rim, lid, inside, far, hole, dot: spot, at: dotAt, pin } = SOLID_SIZES.multi;
  const color: Record<string, string> = { U: '#ff8a3c', F: '#92d3f5', R: '#b79be8', BR: '#e0202a', BL: '#f7d400', L: '#f8f8f6', D: '#7b8286', DR: '#0fbf4f', DBR: '#f398cb', B: '#1a4fd0', DBL: '#86bd2a', DL: '#f7e9ae' };
  const axes = DODECA.map((f) => f.n);
  /** The hollow for a side's circle, under the outer pieces. */
  const well = (n: Vec3): Surf => allOf([cone(n, rim), -1], [plane(n, lid), -1]);
  /** Ten directions across a side, one through the middle of each part of its circle. */
  const spokes = axes.map((n) => {
    const u = normalize(sub(axes.find((m) => Math.abs(dot(m, n) - CRYSTAL_CUT) < 1e-6)!, scale(n, CRYSTAL_CUT)));
    const w = cross(n, u);
    return Array.from({ length: 10 }, (_, k) => add(scale(u, Math.cos(36 * k * D)), scale(w, Math.sin(36 * k * D))));
  });
  /** The window over a part, cut off along the circle. */
  const window = (n: Vec3, out: Vec3): Surf => allOf([plane(n, lid), 1], [cylinder(scale(out, dotAt), n, hole), -1], [cylinder([0, 0, 0], n, far), -1]);
  const middle = allOf(...axes.map((n): Part => [plane(n, CRYSTAL_CUT), -1]));
  const windows = axes.flatMap((n, f) => spokes[f].map((s) => ({ s: window(n, s), at: add(scale(n, (1 + lid) / 2), scale(s, dotAt)) })));
  const shell = anyOf([middle, -1], ...axes.map((n): Part => [allOf([plane(n, CRYSTAL_CUT), 1], [well(n), -1]), -1]), ...windows.map(({ s }): Part => [s, -1]));
  return {
    name: 'mf8 Multi Crazy Pyraminx Crystal', kind: 'Crazy dodecahedron', meta: 'mf8', example: "F R F' R'",
    about: 'A Pyraminx Crystal over a second set of pieces. Under every side lie the ten parts of a circle, each with a dot of colour that shows through a window in the piece above it. They stay behind when the side turns and go along when a neighbour turns, so the outer pieces slide over them.',
    body: [
      ...axes.map((n, i): Face => ({ s: plane(n, 1), color: i, trim: [[cylinder([0, 0, 0], n, far - 0.015), 1]] })),
      ...axes.map((n, i): Face => ({ s: plane(n, inside), color: i, inner: true, trim: [[anyOf(...spokes[i].map((out): Part => [cylinder(scale(out, dotAt), n, spot), -1])), -1]] })),
    ],
    colors: DODECA.map((f) => color[f.name]), group: DODECA_GROUP, views: CRYSTAL_VIEWS, shell,
    holes: PIPES(pin), windows, marks: PINS(pin, 0.8),
    // This far down the cuts miss the middle of the side and leave a small star, hidden under the outer pieces.
    specks: (p) => axes.some((n) => { const h = dot(p, n); return h > 0.8 && h < lid && dot(p, p) - h * h < 0.026; }),
    cuts: [...cutsOf(...axes.map((n) => plane(n, CRYSTAL_CUT))), ...axes.map((n, i): Cut => ({ s: well(n), within: [[i, 1]] }))],
    grips: DODECA.map(({ name, n }) => grip(name, `${name} side`, 'Sides', n, [[plane(n, CRYSTAL_CUT), 1], [well(n), 1]], 72)),
    look: { plastic: BLACK, border: 0.025, corner: 0.018, round: 0.012, ridge: 0.025 }, scramble: 60,
  };
};

// ---------------------------------------------------------------- the towers

const T_FACES = [
  { name: 'F', label: 'front', n: aim(0, Math.asin(1 / 3) / D) },
  { name: 'R', label: 'right', n: aim(120, Math.asin(1 / 3) / D) },
  { name: 'L', label: 'left', n: aim(240, Math.asin(1 / 3) / D) },
  { name: 'D', label: 'bottom', n: neg(Y) },
] as const;
const T_GROUP = groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(T_FACES[0].n, 120 * D)]);
const T_VIEWS: Draft['views'] = { corner: { dir: aim(38, 17), up: Y }, face: { dir: T_FACES[0].n, up: Y }, edge: { dir: aim(60, 35.26), up: Y } };
const towerSides = (depth: number, rim: number) => T_FACES.map(({ n }): Turner => ({ n, layer: plane(n, depth), rim, still: true }));
const towerGrips = (sides: readonly Turner[]) => T_FACES.map(({ name, label, n }, i) => grip(name, `${label} side`, 'Sides', n, turning(sides[i]), 120));

const magicTower = (): Draft => {
  const { bend, depth, rim } = SOLID_SIZES.magicTower;
  const sides = towerSides(depth, rim);
  return {
    name: 'ShengShou Crazy Magic Tower', kind: 'Crazy tetrahedron', meta: 'ShengShou', example: "F R' F' R",
    about: 'A domed tetrahedron whose four sides turn, like Jing’s Pyraminx, with a circle on every side. A circle stays behind when its own side turns, so it goes with the opposite tip.',
    body: T_FACES.map(({ n }, i) => ({ s: ball(scale(n, 1 - 1 / bend), 1 / bend), color: i })), colors: ['#3fce35', '#1c74c4', '#dc2028', '#f5df1a'],
    cuts: ringed(sides), grips: towerGrips(sides), group: T_GROUP, views: T_VIEWS,
    look: { ...PLAIN, through: true, round: 0.03, ridge: 0.06, inner: 0.02 }, crumb: 3e-3, scramble: 30,
  };
};

const mirrorTower = (): Draft => {
  const { depth, rim, shift } = SOLID_SIZES.tower;
  const middle = shift as unknown as Vec3;
  const sides = towerSides(depth, rim);
  const cuts = ringed(sides);
  return {
    name: 'ShengShou Crazy Tower', kind: 'Crazy tetrahedron', meta: 'ShengShou · 10.6 cm', example: "F R' F' R",
    about: 'The Crazy Magic Tower as a mirror puzzle: a flat tetrahedron in one colour whose axes meet beside its middle. All pieces differ in size, so every turn changes the shape, and only the shape tells when it is solved.',
    body: T_FACES.map(({ n }) => ({ s: plane(n, 1 + dot(n, middle)), color: 0 })), colors: [SILVER], offset: neg(middle),
    cuts, grips: towerGrips(sides), under: { body: T_FACES.map(({ n }) => ({ s: plane(n, 1), color: 0 })), cuts }, group: T_GROUP.slice(0, 1), views: T_VIEWS,
    look: { ...silver(0.045), inner: 0.02 }, crumb: 3e-3, shifts: true, scramble: 30,
  };
};

export const CRAZY_SOLIDS: Family = {
  'mf8-crazy-rhomdo-plus': rhomdo,
  'mf8-crazy-pyraminx-crystal': crystal,
  'mf8-multi-crazy-pyraminx-crystal': multi,
  'shengshou-crazy-magic-tower': magicTower,
  'shengshou-crazy-tower': mirrorTower,
};
