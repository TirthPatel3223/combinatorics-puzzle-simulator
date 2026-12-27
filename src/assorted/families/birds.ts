/**
 * Calvin's Bai-Niao-Chao-Feng Fisher Cube: a 3x3x3 turned by 45 degrees in its cube, with curved cuts. All six cuts are one
 * profile turned round their axes, so that every layer glides past the others.
 */

import { type Mat3, type Vec3, axisAngleMat3, mat3Vec } from '../../puzzle/vec';
import { CUBE, D, type Draft, FACES, type Family, GREEN, ORANGE, RED, STICKERS, WHITE, Y, YELLOW, cutsOf, keptBy, layers } from '../kit';
import type { Look } from '../spec';
import { type P2, lathe } from '../surface';

/**
 * Half the cube's edge is 1. Where the cuts run, by the distance from their own axis: read off three flattened faces of the
 * museum's photo (the level cut on a side, the bow round the middle strip and the bows on the top all lie on it), then fitted
 * with the camera (tools/assorted/birdfit.py). Farther in than 0.88 no cut shows; at 1.225 the ridge reaches 0.707, where the
 * leaves end in a point at the top edge.
 */
export const BIRD_SIZES = {
  profile: [[0, 0.52], [0.8, 0.514], [0.89, 0.513], [1, 0.537], [1.08, 0.574], [1.15, 0.62], [1.205, 0.706], [1.25, 0.706], [1.3, 0.65], [1.355, 0.6], [1.42, 0.58], [1.8, 0.57]] as readonly P2[],
  look: { ...STICKERS, border: 0.05, corner: 0.05, round: 0.03, ridge: 0.05 } as Look,
};

export function birds({ profile, look } = BIRD_SIZES): Draft {
  const turned: Mat3 = axisAngleMat3(Y, 45 * D);
  const way = (n: Vec3): Vec3 => mat3Vec(turned, n);
  const cut = (n: Vec3) => lathe(way(n), profile);
  const cuts = cutsOf(...FACES.map(({ n }) => cut(n)));
  return {
    ...CUBE,
    name: 'Bai-Niao-Chao-Feng Fisher Cube',
    kind: 'Fisher cube with curved cuts',
    meta: "Calvin's Puzzle",
    about: 'A 3×3 turned by 45° in its cube, cut in waves instead of straight lines: four bows on the top and the bottom, a slender leaf down the middle of every side. The name means “a hundred birds pay homage to the phoenix”. Every layer always turns, and turns of the four upright layers change the shape.',
    // Top, bottom, front, back, right, left, as the shop shows it.
    colors: [ORANGE, RED, WHITE, YELLOW, '#2f9be0', GREEN],
    cuts,
    grips: layers(cut).map((g) => ({ ...g, axis: way(g.axis) })),
    group: keptBy(CUBE.group, cuts),
    look,
    shifts: true,
    scramble: 40,
    example: "R U R' U2",
  };
}

export const BIRDS: Family = { 'calvins-bao-niao-chao-feng-fisher-cube': birds };
