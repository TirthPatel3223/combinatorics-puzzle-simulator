/**
 * Puzzles whose cuts go deep. MF8's Grilles I: the Grilles II of src/grilles2 with only the larger of the two balls round every
 * corner. ZePuzzles' Super Gem III: DaYan's Gem III with shallower cuts. LimCube's Kaleidoscope Hex Prism: a SuperZ
 * (2x2x2 + Skewb) cut to a hexagonal prism, one half of it turned by 60 degrees. Kanyon's Kaleidoscope Cuboctahedron: two cones
 * round each of eight triangles. LimCube's second Dreidel.
 */

import { type Vec3, axisAngleMat3, dot, normalize } from '../../puzzle/vec';
import { DEEP_RADIUS, FACE_PLANE, SPHERE_CENTRE } from '../../grilles2/config';
import { S as V1 } from '../../dreidel/config';
import { type Draft, type Family, BLUE, CORNERS, CUBE, D, FACES, GREEN, ORANGE, PLAIN, RED, STICKERS, WHITE, Y, YELLOW, Z, aim, at, cutsOf, grip, groupOf, layers, neg, word } from '../kit';
import type { Cut, Face, Grip } from '../spec';
import { type Surf, ball, cone, gap, plane } from '../surface';

const grilles = (): Draft => {
  const round = (c: string) => ball(at(c).map((x) => x * SPHERE_CENTRE) as unknown as Vec3, DEEP_RADIUS);
  return {
    ...CUBE, name: 'MF8 Grilles I', kind: 'Face + corner turns', meta: 'MF8', example: "R UFR R' UFR'",
    about: 'The six faces turn by 90 degrees and the eight corners by 120 degrees, each corner inside a ball so large that its cut runs past the middles of three faces. Every turn is possible at any time. The later Grilles II has a second, smaller cut round every corner.',
    cuts: cutsOf(...FACES.map(({ n }) => plane(n, FACE_PLANE)), ...CORNERS.map(round)),
    grips: [
      ...FACES.map(({ name, label, n }) => grip(name, `${label} face`, 'Faces', n, [[plane(n, FACE_PLANE), 1]], 90, 2)),
      ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[round(c), -1]], 120, 1)),
    ],
    look: { ...STICKERS, border: 0.04, corner: 0.03, round: 0.016, ridge: 0.05 }, scramble: 40,
  };
};

/** The Super Gem III, its squares 1 from the middle and its hexagons where x + y + z = 1.5: the same two numbers for the cuts under them. */
export const GEM_SIZES = { square: 5 / 6, hexagon: 7 / 6 };

const superGem = (): Draft => {
  const { square, hexagon } = GEM_SIZES;
  const hex: Record<(typeof CORNERS)[number], string> = { UFR: YELLOW, UFL: '#ff8a1c', UBL: '#6a2fa0', UBR: '#159a48', DFR: '#a9a9a6', DFL: '#1763cf', DBL: '#fbfbf8', DBR: '#ee3b46' };
  const corner = (c: string, sum: number) => plane(at(c), sum / Math.sqrt(3));
  return {
    ...CUBE, name: 'ZePuzzles Super Gem III', kind: 'Truncated octahedron', meta: 'ZePuzzles', example: "U UFR R' UFL2",
    about: 'Also called Tetradecaminx: a truncated octahedron whose fourteen sides all turn, the squares by 90 degrees and the hexagons by 120 degrees. It has the axes of the DaYan Gem III, but the cuts lie nearer the outside, so that every square shows nine parts and every hexagon thirteen. Nothing jumbles, and the shape never changes. Designed by Jacob Keener.',
    body: [...FACES.map(({ n }, i) => ({ s: plane(n, 1), color: i })), ...CORNERS.map((c, i) => ({ s: corner(c, 1.5), color: 6 + i }))],
    colors: [WHITE, RED, GREEN, BLUE, ORANGE, YELLOW, ...CORNERS.map((c) => hex[c])],
    cuts: cutsOf(...FACES.map(({ n }) => plane(n, square)), ...CORNERS.map((c) => corner(c, hexagon))),
    grips: [
      ...FACES.map(({ name, label, n }) => grip(name, `${label} square`, 'Squares', n, [[plane(n, square), 1]], 90, 2)),
      ...CORNERS.map((c) => grip(c, `${word(c)} hexagon`, 'Hexagons', at(c), [[corner(c, hexagon), 1]], 120, 1)),
    ],
    look: { ...STICKERS, border: 0.03, corner: 0.02, round: 0.014, ridge: 0.03 }, scramble: 60,
  };
};

/** From the middle of the prism to its sides; its ends are √2 times as far away, so that the steeper cuts just reach their rims. */
const SIDE = 0.8;

const hexPrism = (): Draft => {
  // A cube standing on a corner: its three axes lean towards these azimuths. The upper half is the lower one turned by 60 degrees.
  const lean = [0, 120, 240];
  const cube = (az: number): Vec3 => aim(az, Math.atan(Math.SQRT1_2) / D);
  const skew = (az: number): Vec3 => aim(az + 180, Math.asin(1 / 3) / D);
  /** The cuts of one half. The eighth of the cube at its end is one whole piece: the steep cuts stop at it. */
  const cutsIn = (turn: number, side: 1 | -1): Cut[] => {
    const isEnd = (p: Vec3) => lean.every((az) => dot(cube(az + turn), p) * side > 0);
    return lean.flatMap((az): Cut[] => [{ s: plane(cube(az + turn), 0), within: [[0, side]] }, { s: plane(skew(az + turn), 0), within: [[0, side]], where: (p) => !isEnd(p) }]);
  };
  const half = (name: string, label: string, group: string, n: Vec3, degrees: number, rank: number): Grip => grip(name, label, group, n, [[plane(n, 0), 1]], degrees, rank);
  const sides: Face[] = Array.from({ length: 6 }, (_, i) => ({ s: plane(aim(60 * i), SIDE), color: 2 + i }));
  const [f, r, l] = lean.map(cube);
  const [ub, ul, ur] = lean.map(skew);
  return {
    name: 'LimCube Kaleidoscope Hex Prism', kind: '2x2 + Skewb', meta: 'LimCube', example: "U F U2 F'",
    about: 'A 2x2x2 and a Skewb in one hexagonal prism, all cuts through its middle. Its two halves are mirror images, so at first only the cut between them turns. After 60 degrees the cuts of the 2x2x2 run through from half to half and turn by 90 degrees, which changes the shape. The two yellow ends are whole corners: a Skewb half turns only while both of them lie on its axis.',
    body: [{ s: plane(Y, SIDE * Math.SQRT2), color: 0 }, { s: plane(neg(Y), SIDE * Math.SQRT2), color: 1 }, ...sides],
    colors: [YELLOW, '#e6d21c', '#0e47b0', '#e79ccf', '#8b7bd8', '#ff7f24', '#0c9a2a', '#e01e30'],
    group: groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(Z, 180 * D)]),
    views: { corner: { dir: aim(18, 24), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(30), up: Y } },
    cuts: [{ s: plane(Y, 0) }, ...cutsIn(0, -1), ...cutsIn(60, 1)],
    grips: [
      half('U', 'top half', 'Skewb halves', Y, 60, 3), half('D', 'bottom half', 'Skewb halves', neg(Y), 120, 3),
      half('UB', 'half towards the back', 'Skewb halves', ub, 60, 1), half('DF', 'half towards the front', 'Skewb halves', neg(ub), 120, 1),
      half('UL', 'half towards the left', 'Skewb halves', ul, 60, 1), half('DR', 'half towards the lower right', 'Skewb halves', neg(ul), 120, 1),
      half('UR', 'half towards the right', 'Skewb halves', ur, 60, 1), half('DL', 'half towards the lower left', 'Skewb halves', neg(ur), 120, 1),
      half('F', 'upper front half', 'Halves', f, 90, 2), half('B', 'lower back half', 'Halves', neg(f), 90, 2),
      half('R', 'upper half, back right', 'Halves', r, 90, 2), half('RB', 'lower half, front left', 'Halves', neg(r), 90, 2),
      half('L', 'upper half, back left', 'Halves', l, 90, 2), half('LB', 'lower half, front right', 'Halves', neg(l), 90, 2),
    ],
    look: { ...STICKERS, border: 0.032, corner: 0.02, round: 0.016, ridge: 0.03 }, shifts: true, bandaged: true, opening: 'U', scramble: 40,
  };
};

/** Kanyon's cuboctahedron, its squares 1 from the middle: the two cones round every triangle, in degrees. */
export const KALEIDO_SIZES = { tip: 29.4, deep: 50.8 };

const kaleido = (): Draft => {
  const { tip, deep } = KALEIDO_SIZES;
  const isMiddle = (p: Vec3) => CORNERS.every((c) => gap(cone(at(c), tip), p) > 0) && CORNERS.filter((c) => gap(cone(at(c), deep), p) < 0).length < 2;
  const tri: Record<(typeof CORNERS)[number], string> = { UFR: '#7a5fd0', UFL: '#5fa08c', UBL: '#6b4a32', UBR: '#e81f9c', DFR: '#94897f', DFL: '#4b1f6e', DBL: '#fb5a6c', DBR: '#0f36b5' };
  return {
    ...CUBE, name: 'Kanyon Kaleidoscope Cuboctahedron', kind: 'Cuboctahedron', meta: 'Kanyon', example: "UFR ufl UFR' ufl'",
    about: 'A cuboctahedron in fourteen colours. The eight triangles turn by 120 degrees, each in two layers that end in cones: a small one that takes the points of the neighbouring triangles along, and a large one that reaches almost to the middles of the squares. Every turn is possible at any time.',
    body: [...FACES.map(({ n }, i) => ({ s: plane(n, 1), color: i })), ...CORNERS.map((c, i) => ({ s: plane(at(c), 2 / Math.sqrt(3)), color: 6 + i }))],
    colors: ['#eef3f4', '#f7e51c', '#ff7d12', '#e8262d', '#12cf66', '#3aa3e8', ...CORNERS.map((c) => tri[c])],
    // The parts in no more than one large cone lie in the middles of the squares and touch each other only at the centre: planes tell them apart.
    cuts: [
      ...cutsOf(...CORNERS.map((c) => cone(at(c), tip)), ...CORNERS.map((c) => cone(at(c), deep))),
      ...[0, 1, 2].flatMap((k) => [1, -1].map((side): Cut => {
        const [i, j] = [(k + 1) % 3, (k + 2) % 3];
        const n: [number, number, number] = [0, 0, 0];
        [n[i], n[j]] = [1, side];
        return { s: plane(n, 0), where: (p) => Math.abs(p[k]) < Math.max(Math.abs(p[i]), Math.abs(p[j])) && isMiddle(p) };
      })),
    ],
    grips: [
      ...CORNERS.map((c) => grip(c, `${word(c)} triangle, both layers`, 'Triangles', at(c), [[cone(at(c), deep), -1]], 120, 1)),
      ...CORNERS.map((c) => grip(c.toLowerCase(), `${word(c)} triangle, outer layer`, 'Outer layers', at(c), [[cone(at(c), tip), -1]], 120, 2)),
    ],
    look: { ...PLAIN, round: 0.022, ridge: 0.03, inner: 0.015 }, scramble: 50,
  };
};

/** LimCube's first Dreidel is src/dreidel; its second one has the same cuts but none of the layers' inside a corner. */
const dreidel = (): Draft => {
  // Round a corner a cone from the inner end of its cubie, through the edges of that cubie. Down from there runs the profile.
  const tip = V1 * Math.sqrt(3);
  const round = (c: string): Surf => ({ kind: 'lathe', a: normalize(neg(at(c))), line: [[0, -tip], [1, -tip - Math.SQRT1_2]], by: 0 });
  const outside = (p: Vec3) => CORNERS.every((c) => gap(round(c), p) > 0);
  // The layers' planes, each as a corner turned by 60 degrees would meet it.
  const turned = (c: string): Vec3[] => { const v = at(c); return [0, 1, 2].map((k) => v.map((x, i) => (i === k ? -x : 2 * x)) as unknown as Vec3); };
  return {
    ...CUBE, name: 'LimCube 3x3 Dreidel V2', kind: '3x3 + corner turns', meta: 'LimCube', example: "UFR UFL UBL UBR U UFR'",
    about: 'A 3x3x3 whose eight corners turn inside cones, by 60 degrees at a time. In this simpler second version the corners are not cut by the layers: a layer turns only after each of its four corners has made an odd number of 60-degree turns, and then it leaves one sliver of every corner behind. That moves the slivers about and changes the shape.',
    colors: [WHITE, '#ffe01a', '#3cb521', '#1f6fb5', '#ee2b2f', '#ff5fae'],
    cuts: [
      ...CORNERS.map((c): Cut => ({ s: round(c) })),
      ...FACES.map(({ n }): Cut => ({ s: plane(n, V1), where: outside })),
      ...CORNERS.flatMap((c, i) => turned(c).map((n): Cut => ({ s: plane(n, V1), within: [[i, -1]] }))),
    ],
    grips: [
      ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[round(c), -1]], 60, 3)),
      ...layers((n) => plane(n, V1)),
    ],
    look: { ...STICKERS, border: 0.042, corner: 0.022, round: 0.02, ridge: 0.045 }, shifts: true, bandaged: true, scramble: 60,
  };
};

export const DEEP: Family = {
  'fangshi-limcube-3x3-dreidel-v2': dreidel,
  'kanyon-kaleidoscope-cuboctahedron': kaleido,
  'mf8-grilles-i': grilles,
  'super-gem-iii-cube-tetradecaminx': superGem,
  'fangshi-kaleidoscope-hex-prism': hexPrism,
};
