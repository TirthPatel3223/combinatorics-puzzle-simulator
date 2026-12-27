/**
 * mf8's Crazy Pentahedra: triangular prisms with bulging sides, whose ends turn by 120 degrees and whose sides by 180. The eight
 * planets have three level layers; which sides have a circle, and whether it stays, is mf8's own chart (docs/crazy-shapes.md). The
 * 5-Layer has a thin layer more at both ends and circles on its three sides only.
 */

import { axisAngleMat3 } from '../../puzzle/vec';
import { type Vec3, scale } from '../../puzzle/vec';
import { type Draft, type Family, D, PLAIN, STICKERS, Y, Z, aim, grip, groupOf, neg } from '../kit';
import type { Cut, Face, Grip } from '../spec';
import { type Surf, ball, plane } from '../surface';
import { type Turner, listed, ringed, slab, turning } from './crazykit';

/**
 * The middles of the sides are 1 from the axis. `side`: radius of the balls the sides lie on; `half`: half the height; `end`: radius of
 * the ends' balls (their ends are flat on the planets); `levels`: heights of the level cuts; `cross`, `bend`: where the cut under a side crosses the axis, and its radius;
 * `rim`, `cap`: half the angles of the circles' cones on the sides and the ends.
 */
export const PENTA_SIZES = {
  planets: { side: 2.12, half: 0.916, end: Infinity, levels: [0.3045], cross: 0.405, bend: 1.61, rim: 42.4, cap: 36.8 },
  five: { side: 2.1, half: 1.09, end: 33, levels: [0.922, 0.3235], cross: 0.4054, bend: 1.68, rim: 43.5, cap: 0 },
};
type Size = (typeof PENTA_SIZES)['planets'];

const ENDS = [{ name: 'U', label: 'top', n: Y }, { name: 'D', label: 'bottom', n: neg(Y) }] as const;
const SIDES = [{ name: 'F', label: 'front', n: aim(0) }, { name: 'R', label: 'right', n: aim(120) }, { name: 'L', label: 'left', n: aim(240) }] as const;
/** Purple and yellow ends; white in front, blue on its right, orange on its left. */
const COLORS = ['#6a2fa0', '#ffc400', '#f1f0ea', '#1f55c8', '#ff7a24'];
const STICKER_COLORS = ['#7d3f9c', '#f0d800', '#f6f6f4', '#5fbdea', '#f58220'];
const NAMES = ['purple', 'yellow', 'white', 'blue', 'orange'];

/** Per side U, D, F, R, L: '0' the circle stays, '1' it turns, '-' no circle. */
type Code = string;

function pentahedron(size: Size, code: Code, stickers: boolean): Omit<Draft, 'name' | 'about' | 'meta' | 'example' | 'kind'> {
  const { side, half, end, levels, cross, bend, rim, cap } = size;
  const dome = (n: Vec3, high: number, r: number): Surf => (r === Infinity ? plane(n, high) : ball(scale(n, high - r), r));
  const body: Face[] = [...ENDS.map(({ n }, i) => ({ s: dome(n, half, end), color: i })), ...SIDES.map(({ n }, i) => ({ s: dome(n, 1, side), color: 2 + i }))];
  const under = (n: Vec3): Surf => ball(scale(n, cross - bend), bend);
  const ringOf = (i: number, angle: number) => (code[i] === '-' ? {} : { rim: angle, still: code[i] === '0' });
  const ends = ENDS.map(({ n }, i): Turner => ({ n, layer: plane(n, levels[0]), ...ringOf(i, cap) }));
  const sides = SIDES.map(({ n }, i): Turner => ({ n, layer: under(n), ...ringOf(2 + i, rim) }));
  const inner = levels.slice(1).flatMap((y) => ENDS.map(({ n }): Cut => ({ s: plane(n, y) })));
  const last = levels[levels.length - 1];
  const grips: Grip[] = [
    ...ENDS.map(({ name, label, n }, i) => grip(name, `${label} layer`, 'Level layers', n, turning(ends[i]), 120)),
    ...levels.slice(1).flatMap((y, k) => ENDS.map(({ name, label, n }) => grip(`${k + 2}${name}`, `layer ${k + 2} from the ${label}`, 'Level layers', n, [[plane(n, y), 1], [plane(n, levels[k]), -1]], 120))),
    grip('E', 'middle layer', 'Level layers', neg(Y), slab([[plane(Y, last), -1], [plane(neg(Y), last), -1]], levels.length > 1 ? [] : ends), 120),
    ...SIDES.map(({ name, label, n }, i) => grip(name, `${label} side`, 'Sides', n, turning(sides[i]), 180, 2)),
  ];
  const order = ['U', '2U', 'E', '2D', 'D'];
  const level = grips.filter((g) => order.includes(g.name)).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  return {
    body, colors: stickers ? STICKER_COLORS : COLORS,
    cuts: [...ringed([...ends, ...sides]), ...inner],
    grips: [...level, ...grips.filter((g) => !order.includes(g.name))],
    group: groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(Z, 180 * D)]),
    look: stickers ? { ...STICKERS, border: 0.036, corner: levels.length > 1 ? 0.012 : 0.03, round: 0.02, ridge: 0.03 } : { ...PLAIN, round: 0.022, ridge: 0.03, inner: 0.015 },
    views: { corner: { dir: aim(38, 27), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(60), up: Y } },
    crumb: 5e-4,
    scramble: 36,
  };
}

const PLANETS = {
  mercury: '10---',
  venus: '--011',
  earth: '00101',
  mars: '01011',
  jupiter: '00---',
  saturn: '--100',
  uranus: '00000',
  neptune: '01001',
} as const;

const rule = (code: Code): string => {
  const having = (c: string) => NAMES.filter((_, i) => code[i] === c);
  const [stay, go, none] = [having('0'), having('1'), having('-')];
  return [
    stay.length ? `The circle${stay.length > 1 ? 's' : ''} on ${listed(stay)} stay${stay.length > 1 ? '' : 's'} behind when the side turns${go.length ? ',' : '.'}` : '',
    go.length ? `${stay.length ? 'the one' : 'The circle'}${go.length > 1 ? 's' : ''} on ${listed(go)} ${go.length > 1 ? 'go' : 'goes'} along.` : '',
    none.length ? `The ${listed(none)} sides have no circle.` : '',
  ].filter(Boolean).join(' ');
};

const planet = (key: keyof typeof PLANETS): Draft => ({
  ...pentahedron(PENTA_SIZES.planets, PLANETS[key], true),
  kind: 'Crazy pentahedron', name: `Crazy Pentahedron · ${key[0].toUpperCase()}${key.slice(1)}`, meta: 'mf8 · Daqing Bao · 2012', example: "(U F E') x 2",
  about: `A triangular prism with bulging sides and three level layers, one of eight named after the planets. ${rule(PLANETS[key])} It never changes shape.`,
});

export const CRAZY_PENTA: Family = {
  'mf8-crazy-pentahedron-mercury': () => planet('mercury'),
  'mf8-crazy-pentahedron-venus': () => planet('venus'),
  'mf8-crazy-pentahedron-earth': () => planet('earth'),
  'mf8-crazy-pentahedron-mars': () => planet('mars'),
  'mf8-crazy-pentahedron-jupiter': () => planet('jupiter'),
  'mf8-crazy-pentahedron-saturn': () => planet('saturn'),
  'mf8-crazy-pentahedron-uranus': () => planet('uranus'),
  'mf8-crazy-pentahedron-neptune': () => planet('neptune'),
  'mf8-crazy-5-layer-pentahedron': () => ({
    ...pentahedron(PENTA_SIZES.five, '--010', true),
    kind: 'Crazy pentahedron', name: 'mf8 Crazy 5-Layer Pentahedron', meta: 'mf8 · Daqing Bao', example: "(2U F U' E) x 2",
    about: `The Crazy Pentahedron with a thin layer more at the top and at the bottom. ${rule('--010')} It never changes shape.`,
  }),
};
