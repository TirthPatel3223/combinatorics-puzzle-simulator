/**
 * LanLan's cubes with hearts. The Honey Copter: a Redi Cube whose corners are cut along one outline round their axis, which leaves
 * a clover of four hearts on every face. The Gear Honey Copter: a 3x3x3 with hidden gears whose six layers are cut along
 * another such outline. The outlines were traced from faces flattened by their own symmetry: docs/cubicle-copters.md.
 */

import { type Vec3, dot } from '../../puzzle/vec';
import { type Draft, type Family, CORNERS, CUBE, D, FACES, STICKERS, X, Y, Z, at, cutsOf, grip, neg, word } from '../kit';
import type { Cut, Grip } from '../spec';
import { type P2, type Surf, allOf, ball, plane } from '../surface';

/** On a face [-1, 1]^2, for the heart that points at the middle from above: how far its slit reaches down, and the middle and radius of a lobe. */
export const HONEY = { slit: 0.705, x: 0.261, y: 0.631, r: 0.252 };
/** The same for the hidden gears; its straight sides stand `gap` off the diagonals' crossing, the corners stop at `wide` from the middle lines, down to `deep`, and a ball of the mechanism is the floor between them. */
export const GEARED = { slit: 0.732, x: 0.2315, y: 0.682, r: 0.183, gap: 0.192, hollow: { wide: 0.052, deep: 0.3 }, ball: 0.42 };

/** Points on a circle from one angle to another. */
const arc = (x: number, y: number, r: number, from: number, to: number): P2[] => {
  const n = Math.ceil(Math.abs(to - from) / 3);
  return Array.from({ length: n + 1 }, (_, i): P2 => {
    const t = (from + ((to - from) * i) / n) * D;
    return [x + r * Math.cos(t), y + r * Math.sin(t)];
  });
};

/** Where the line from a point outside a circle touches it, as an angle; there are two such places, on either `side` of the line to the middle. */
const touching = (x: number, y: number, r: number, [px, py]: P2, side: 1 | -1): number => (Math.atan2(py - y, px - x) + side * Math.acos(r / Math.hypot(px - x, py - y))) / D;
/** More points on the straight stretches: turned round an axis they are not straight. */
const finely = (line: readonly P2[]): P2[] => line.flatMap(([x, y], i): P2[] => {
  const [a, b] = line[Math.max(0, i - 1)];
  const n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / 0.03));
  return Array.from({ length: n }, (_, k): P2 => [a + ((x - a) * (k + 1)) / n, b + ((y - b) * (k + 1)) / n]);
});

/** What a line drawn on the front face sweeps when it turns round an axis: (distance from the axis, height). The first and last stretch run on. */
function swept(a: Vec3, line: readonly P2[], start: P2, end: P2): Surf {
  const l = Math.hypot(...a);
  const all = finely(line).map(([x, y]): P2 => {
    const h = (a[0] * x + a[1] * y + a[2]) / l;
    return [Math.sqrt(Math.max(0, x * x + y * y + 1 - h * h)), h];
  });
  return { kind: 'lathe', a: [a[0] / l, a[1] / l, a[2] / l], line: [start, ...all, end], by: 0 };
}

/** From the middle of the front face along the diagonal, round the farther lobe of the upper heart and up its slit. */
const honeyLine: P2[] = [[0, 0], ...arc(-HONEY.x, HONEY.y, HONEY.r, 225, touching(-HONEY.x, HONEY.y, HONEY.r, [0, HONEY.slit], 1)), [0, HONEY.slit], [0, 0.85], [0, 1]];
const honeyCut = (() => {
  const s = swept([1, 1, 1], honeyLine, [0, 1 / Math.sqrt(3)], [2.4, 3]) as Extract<Surf, { kind: 'lathe' }>;
  return (c: string): Surf => ({ ...s, a: at(c).map((x) => x / Math.sqrt(3)) as unknown as Vec3 });
})();

const HEARTS = { ...STICKERS, border: 0.05, corner: 0.03, round: 0.024, ridge: 0.05, along: 0.025 };
/** The two tips that the hearts leave of the slim pieces between them stay black: they are too small for stickers. */
const BARE_TIPS = CUBE.body.map((f) => ({ ...f, least: 0.01 }));
const honey = (): Draft => ({
  ...CUBE, body: BARE_TIPS, name: 'LanLan Honey Copter', kind: 'Corner turning', meta: 'LanLan', example: "UFR UFL UFR' UFL'",
  about: 'A Redi Cube in disguise, by Runchuan Lan: the eight corners turn by 120 degrees, each with the three edges beside it, and the twelve edges carry two hearts each. The hearts meet in the middle of a face, so there are no centres. Every turn is possible at any time and the shape never changes.',
  cuts: cutsOf(...CORNERS.map(honeyCut)), grips: CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[honeyCut(c), 1]], 120)),
  look: HEARTS, scramble: 25,
});

/** Under the top layer on the front face, from the middle to the right: along its middle line, up beside the right heart, round its upper lobe and back into the slit. */
const gearLine: P2[] = [[0, 0], [GEARED.gap, 0], ...arc(GEARED.y, GEARED.x, GEARED.r, 135, touching(GEARED.y, GEARED.x, GEARED.r, [GEARED.slit, 0], 1)), [GEARED.slit, 0], [0.85, 0], [1, 0]];
const gearCut = (() => {
  const s = swept(Y, gearLine, [0, 0], [3, 0]) as Extract<Surf, { kind: 'lathe' }>;
  return (n: Vec3): Surf => ({ ...s, a: n });
})();

const geared = (): Draft => {
  /** A half turn of a layer takes the middle layer beside it a quarter turn along. */
  const turn = ({ name, label, n }: (typeof FACES)[number]): Grip => ({
    ...grip(name, `${label} layer`, 'Faces', n, [[gearCut(n), 1]], 180, 1), cycle: 4,
    drags: { axis: n, region: [[gearCut(n), -1], [gearCut(neg(n)), -1]], ratio: 0.5 },
  });
  const { wide, deep } = GEARED.hollow;
  // The corners stop short of each other in the middle of a face; the tips of the hearts reach into the space they leave.
  const hollows = FACES.flatMap(({ n }) => {
    const [u, w] = [X, Y, Z].filter((v) => !dot(v, n));
    return [[u, w], [neg(u), w], [w, u], [neg(w), u]].map(([v, o]) => allOf([gearCut(v), 1], [plane(v, wide), -1], [plane(o, 0.3), -1], [plane(neg(o), 0.3), -1], [plane(n, deep), 1]));
  });
  return {
    ...CUBE, body: BARE_TIPS, name: 'LanLan Gear Honey Copter', kind: '3×3 with hidden gears', meta: 'LanLan', example: "U R F'",
    about: 'Also sold as the LanLan Gear Heart Cube. It looks like the Honey Copter but turns like a gear cube: hidden gears take the middle layer along, so that a half turn of a side turns the middle beside it by a quarter. A side is back where it was after two half turns, the middle only after four.',
    cuts: [{ s: ball([0, 0, 0], GEARED.ball) }, ...FACES.map(({ n }): Cut => ({ s: gearCut(n), within: [[0, 1]] }))], grips: FACES.map(turn), holes: hollows,
    look: { ...HEARTS, border: 0.052 }, scramble: 20,
  };
};

export const HEART_CUBES: Family = { 'lanlan-honey-copter': honey, 'lanlan-gear-honey-copter': geared };
