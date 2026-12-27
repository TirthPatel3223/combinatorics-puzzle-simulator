/**
 * mf8's octahedra with circles. Eight sides turn by 120 degrees, each a layer under a flat cut parallel to the side.
 *
 *   Crazy Octahedron Plus (with DaYan): shallow layers, a triangle in the middle of every side; circles on all sides (Venus) or on
 *     every other one, of which none to three stay when the side turns.
 *   Crazy Octahedron I, II, III: the cuts of the neighbours meet in the middle of a side, just before it, or just past it. No circle turns.
 */

import { type Draft, type Family, CORNERS, CUBE_GROUP, STICKERS, PLAIN, Y, aim, at, grip } from '../kit';
import { normalize } from '../../puzzle/vec';
import { plane } from '../surface';
import { type Turner, listed, ringed, turning } from './crazykit';

/** The sides are 1 from the middle. `depth`: how far their cuts are; `rim`: half the angle of the circles' cones, in degrees. Fitted (tools/assorted/groovefit.py). */
export const OCTA_SIZES = {
  plus: { depth: 0.503, rim: 32.7 },
  i: { depth: 1 / 3, rim: 25.1 },
  ii: { depth: 0.418, rim: 26.6 },
  iii: { depth: 0.2575, rim: 23.7 },
};
type Corner = (typeof CORNERS)[number];
const SCHEME: Record<Corner, readonly [name: string, sticker: string, plastic: string]> = {
  UFR: ['white', '#f4f4f1', '#efeee9'],
  UFL: ['pink', '#e79bd0', '#ff7fc0'],
  UBL: ['orange', '#ff7d14', '#ff7a2c'],
  UBR: ['blue', '#1f86dc', '#2aa3cf'],
  DFR: ['red', '#e3202c', '#e02530'],
  DFL: ['green', '#1fae3c', '#58d62f'],
  DBL: ['yellow', '#f4e81c', '#c9e000'],
  DBR: ['purple', '#7d62b8', '#6a2fb5'],
};
/** Every other side: those with a circle on Mars and Jupiter, and on Mercury and Saturn. */
const WHITE_ONES = ['UFR', 'UBL', 'DFL', 'DBR'] as const;
const RED_ONES = ['DFR', 'UBR', 'UFL', 'DBL'] as const;

const octahedron = (size: { depth: number; rim: number }, round: readonly Corner[], still: readonly Corner[], plastic: boolean): Omit<Draft, 'name' | 'about' | 'meta' | 'example'> => {
  const sides = CORNERS.map((c): Turner => ({ n: normalize(at(c)), layer: plane(at(c), size.depth), ...(round.includes(c) ? { rim: size.rim, still: still.includes(c) } : {}) }));
  return {
    kind: 'Crazy octahedron',
    body: CORNERS.map((c, i) => ({ s: plane(at(c), 1), color: i })),
    colors: CORNERS.map((c) => SCHEME[c][plastic ? 2 : 1]),
    cuts: ringed(sides),
    grips: CORNERS.map((c, i) => grip(c, `${SCHEME[c][0]} side`, 'Sides', at(c), turning(sides[i]), 120)),
    group: CUBE_GROUP.filter((m) => round.every((c) => round.some((d) => { const [p, q] = [at(c), at(d)]; return [0, 1, 2].every((k) => Math.abs(m[3 * k] * p[0] + m[3 * k + 1] * p[1] + m[3 * k + 2] * p[2] - q[k]) < 1e-6); }))),
    look: plastic ? { ...PLAIN, through: true, round: 0.022, ridge: 0.035, inner: 0.015 } : { ...STICKERS, border: 0.042, corner: 0.03, round: 0.02, ridge: 0.035 },
    views: { corner: { dir: aim(27, 21), up: Y }, face: { dir: normalize([1, 1, 1]), up: Y }, edge: { dir: normalize([0, 1, 1]), up: Y } },
    crumb: 5e-4,
    scramble: 45,
  };
};

const PLANETS = {
  mercury: { round: RED_ONES, still: ['DFR', 'UBR', 'UFL'] },
  venus: { round: CORNERS, still: CORNERS },
  mars: { round: WHITE_ONES, still: [] },
  jupiter: { round: WHITE_ONES, still: ['UFR'] },
  saturn: { round: RED_ONES, still: ['DFR', 'UBR'] },
} as const satisfies Record<string, { readonly round: readonly Corner[]; readonly still: readonly Corner[] }>;

const colours = (list: readonly Corner[]) => listed(list.map((c) => SCHEME[c][0]));
const planet = (key: keyof typeof PLANETS): Draft => {
  const { round, still }: { round: readonly Corner[]; still: readonly Corner[] } = PLANETS[key];
  const go = round.filter((c) => !still.includes(c));
  const rule = !go.length
    ? 'All eight sides have a circle, and none of the circles turns with its side.'
    : `The ${colours(round)} sides have a circle. ${!still.length ? 'All four turn with their sides.' : `${still.length === 1 ? `The ${colours(still)} one stays` : `The ${colours(still)} ones stay`} behind when the side turns, the ${colours(go)} ${go.length === 1 ? 'one goes' : 'ones go'} along.`}`;
  return {
    ...octahedron(OCTA_SIZES.plus, round, still, true),
    name: `Crazy Octahedron Plus · ${key[0].toUpperCase()}${key.slice(1)}`, meta: 'DaYan + mf8', example: "UFR DFR UFR' DFR'",
    about: `One of the five Crazy Octahedron Plus puzzles named after planets. ${rule} A turn never blocks another one.`,
  };
};

const deep = (size: 'i' | 'ii' | 'iii', about: string): Draft => ({
  ...octahedron(OCTA_SIZES[size], CORNERS, CORNERS, false),
  name: `mf8 Crazy Octahedron ${size.toUpperCase()}`, meta: 'mf8', example: "UFR DFR UFR' DFR'",
  about: `${about} No circle turns with its side: it goes along only when a neighbour turns.`,
});

export const CRAZY_OCTA: Family = {
  'dayan-mf8-crazy-octahedron-plus-mercury': () => planet('mercury'),
  'dayan-mf8-crazy-octahedron-plus-venus': () => planet('venus'),
  'dayan-mf8-crazy-octahedron-plus-mars': () => planet('mars'),
  'dayan-mf8-crazy-octahedron-plus-jupiter': () => planet('jupiter'),
  'dayan-mf8-crazy-octahedron-plus-saturn': () => planet('saturn'),
  'mf8-crazy-octahedron-i': () => deep('i', 'A face-turning octahedron with a circle on every side. The cuts of the three neighbours meet in the middle of the side and divide the circle into six parts.'),
  'mf8-crazy-octahedron-ii': () => deep('ii', 'A face-turning octahedron with a circle on every side. The cuts lie a little nearer the outside than on the Crazy Octahedron I, so each circle has a small triangle in its middle that no neighbour takes along.'),
  'mf8-crazy-octahedron-iii': () => deep('iii', 'A face-turning octahedron with a circle on every side. The cuts lie a little deeper than on the Crazy Octahedron I: the small triangle in the middle of each circle belongs to all three neighbours and goes along with each of them.'),
};
