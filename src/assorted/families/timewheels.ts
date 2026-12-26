/**
 * MoYu's time wheels: a 3x3x3 whose layers are cut by large balls, so that a middle layer is widest in the middle of a face and
 * runs out thin at the edges, and round every one of the six axes a wheel that also turns by itself. The Fisher and the Axis
 * Time Wheel are the same inside; their cube stands turned about the mechanism.
 */

import { type Mat3, type Vec3, axisAngleMat3, mat3Vec, normalize, scale } from '../../puzzle/vec';
import { type Draft, type Family, CUBE, D, FACES, PLAIN, STICKERS, X, Y, Z, cubeBody, grip, keptBy, neg } from '../kit';
import type { Cut, Face, Grip } from '../spec';
import { type Surf, ball, cylinder, plane } from '../surface';

/** The ball round a point on an axis that passes through two points of a profile (distance from the axis, height), beyond which a layer lies. */
export function bowl(n: Vec3, [r1, h1]: readonly [number, number], [r2, h2]: readonly [number, number]): Surf {
  const c = (r2 * r2 + h2 * h2 - r1 * r1 - h1 * h1) / (2 * (h2 - h1));
  return ball(scale(n, c), Math.hypot(r1, h1 - c));
}

type Profile = readonly [readonly [number, number], readonly [number, number]];
/** What a time wheel is made of: how its layers are cut, how wide its wheels are, and how the mechanism stands in the cube. */
interface Plan {
  readonly layer: Profile;
  readonly wheel: number;
  readonly turned?: Mat3;
}

function timeWheel({ layer, wheel, turned }: Plan, d: Pick<Draft, 'name' | 'meta' | 'about' | 'example' | 'look'> & Partial<Draft>): Draft {
  const way = (v: Vec3): Vec3 => (turned ? mat3Vec(turned, v) : v);
  const cut = (n: Vec3) => bowl(way(n), ...layer);
  const round = (n: Vec3) => cylinder([0, 0, 0], way(n), wheel);
  const cuts: Cut[] = [...FACES.map(({ n }): Cut => ({ s: cut(n) })), ...FACES.map(({ n }, i): Cut => ({ s: round(n), within: [[i, 1]] }))];
  const grips: Grip[] = [
    ...FACES.map(({ name, label, n }) => grip(name, `${label} layer`, 'Faces', way(n), [[cut(n), 1]], 90, 2)),
    ...([['M', 'left', neg(X), X], ['E', 'bottom', neg(Y), Y], ['S', 'front', Z, Z]] as const).map(([name, side, axis, n]) => grip(name, `middle layer, turning like the ${side}`, 'Middle layers', way(axis), [[cut(n), -1], [cut(neg(n)), -1]], 90, 1)),
    ...FACES.map(({ name, label, n }) => grip(`w${name}`, `${label} wheel`, 'Wheels', way(n), [[cut(n), 1], [round(n), -1]], 90, 3)),
  ];
  return { ...CUBE, kind: 'Time wheel', cuts, grips, group: keptBy(CUBE.group, cuts), scramble: 40, crumb: 4e-4, ...d };
}

/** Wheels that stand out of the cube. */
function standing(radius: number, height: number): Face[] {
  return ([X, Y, Z] as const).flatMap((a, k): Face[] => {
    const i = FACES.findIndex(({ n }) => n === a || (n[0] === a[0] && n[1] === a[1] && n[2] === a[2]));
    const j = FACES.findIndex(({ n }) => n[0] === -a[0] && n[1] === -a[1] && n[2] === -a[2]);
    return [
      { s: plane(a, height), color: i, part: k + 1 },
      { s: plane(neg(a), height), color: j, part: k + 1 },
      { s: cylinder([0, 0, 0], a, radius), color: i, part: k + 1, bare: true },
    ];
  });
}

const WHEEL = 0.5;

export const TIME_WHEELS: Family = {
  'moyu-wheel-of-time': () =>
    timeWheel({ layer: [[1, 0.18], [Math.SQRT2, 0.045]], wheel: WHEEL }, {
      name: 'Wheel of Time', meta: 'MoYu', example: "R wU R' U2", look: { ...STICKERS, border: 0.035, corner: 0.03 }, body: [...cubeBody, ...standing(WHEEL, 1.17)],
      about: 'A 3×3×3 with a round wheel standing out of every face. The nine parts of a wheel turn together by themselves, and a layer takes the parts of the wheels beside it along.',
    }),
  'moyu-axis-time-wheel': () =>
    timeWheel({ layer: [[1, 0.199], [1.5, 0.065]], wheel: 0.471, turned: axisAngleMat3(normalize([1, 1, 1]), 60 * D) }, {
      name: 'Axis Time Wheel', meta: 'MoYu', example: "R wU R' U2", look: PLAIN, shifts: true,
      about: 'The Time Wheel in a cube turned by 60° about a corner. Three wheels lie round one corner and three round the corner across; almost every turn takes the cube out of shape.',
    }),
  'moyu-fisher-time-wheel': () =>
    timeWheel({ layer: [[1, 0.21], [1.64, 0.113]], wheel: WHEEL, turned: axisAngleMat3(Y, 45 * D) }, {
      name: 'Fisher Time Wheel', meta: 'MoYu', example: "R wU R' U2", look: { ...STICKERS, border: 0.035, corner: 0.03 }, shifts: true,
      about: 'The Time Wheel in a cube turned by 45°. The white and the yellow face have a whole wheel each; the other four wheels lie across the upright edges.',
    }),
};
