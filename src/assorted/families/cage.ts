/** The Lefun Centrosphere: a 3x3x3 with a ball in the middle, whose eight corners are drawn out to a cube round it. */

import { type Vec3 } from '../../puzzle/vec';
import { BLACK, BLUE, CUBE, type Draft, FACES, type Family, GREEN, ORANGE, RED, WHITE, X, Y, YELLOW, Z, cutsOf, layers, neg } from '../kit';
import type { Look } from '../spec';
import { type Part, type Surf, allOf, ball, cylinder, plane } from '../surface';

const O: Vec3 = [0, 0, 0];
const AXES = [X, Y, Z];

/**
 * Half the cube's edge is 1. The ball, the round hole in every side, the floor of the trench between them (its height at 0.5 from
 * the hole's axis, and how steeply it rises outwards), the cuts through the ball, and where they step down to the middle: fitted
 * to three photos of the museum one by one, which agree to 0.02 (tools/assorted/cagefit.py; docs/walls-and-blades.md).
 */
export const CAGE_SIZES = {
  ball: 0.92, hole: 0.813, floor: 0.573, slope: 0.82, cut: 0.254, step: 1.075,
  /** The flat panels on the frame lie a little deeper than its rims: how much, and how wide the rims are. */
  panel: 0.018, rim: 0.05,
  look: { plastic: BLACK, border: 0, corner: 0, round: 0.014, ridge: 0.03, inner: 0.008, skin: 'paint', through: true } as Look,
};

function centrosphere(): Draft {
  const { ball: r, hole, floor, slope, cut, step, panel, rim, look } = CAGE_SIZES;
  /** Over the ball a layer ends at `cut`; the frame, farther out than the edges reach, is parted in the middle. */
  const stepped = (a: Vec3): Surf => ({ kind: 'lathe', a, line: [[0, cut], [step, cut], [step, 0], [2, 0]], by: 0 });
  const sides = FACES.map(({ n }) => n);
  const bore = (a: Vec3): Part => [cylinder(O, a, hole), -1];
  const across = (n: Vec3) => AXES.filter((a) => a.every((x, i) => x * n[i] === 0));
  return {
    ...CUBE,
    name: 'Lefun Deformed 3x3 Centrosphere',
    kind: 'Ball in a cube',
    meta: 'LeFun, 2018',
    about: 'A 3×3 in the shape of a ball, with its eight corners drawn out to a cube around it. You see the ball through a round window in every side; the edges reach out just as far as the frame lets them pass. It turns like a 3×3.',
    colors: [YELLOW, WHITE, BLUE, GREEN, RED, ORANGE],
    holes: [
      // The trench round the ball.
      ...sides.map((n) => allOf(bore(n), [ball(O, r), 1], [{ kind: 'lathe', a: n, line: [[0, floor - 0.5 * slope], [1, floor + 0.5 * slope]], by: 0 }, 1])),
      // The slits between the edges and the frame.
      ...AXES.map((a) => { const [b, c] = across(a); return allOf(bore(b), bore(c), [cylinder(O, a, step), 1], [plane(a, cut), -1], [plane(neg(a), cut), -1]); }),
      // The panels.
      ...sides.flatMap((n) => { const [b, c] = across(n); return [b, neg(b)].flatMap((u) => [c, neg(c)].map((v) => allOf([plane(n, 1 - panel), 1], [cylinder(O, n, hole + rim), 1], [plane(u, 1 - rim), -1], [plane(v, 1 - rim), -1], [plane(u, rim), 1], [plane(v, rim), 1]))); }),
    ],
    sunken: 0.4,
    cuts: cutsOf(...sides.map(stepped)),
    grips: layers(stepped),
    look,
    scramble: 25,
    example: "R U R' U'",
  };
}

export const CAGES: Family = { 'lefun-deformed-3x3-centrosphere': centrosphere };
