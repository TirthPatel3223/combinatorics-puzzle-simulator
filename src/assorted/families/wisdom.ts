/** DaYan's Wheels of Wisdom: a 3x3x3 with a wheel on every face, cut like the cube and once more halfway between, so that it also turns alone. */

import { add, normalize, scale } from '../../puzzle/vec';
import { CUBE, FACES, type Family, STICKERS, X, Y, Z, cubeBody, grip, layers } from '../kit';
import type { Cut } from '../spec';
import { cylinder, plane } from '../surface';
import { standing } from './hexadecagons';

/** Fitted to two photos, in half edges of the cube: the cuts, the wheels' radius (they just touch) and how far they reach. */
export const WISDOM_SIZES = { cut: 0.42, radius: 0.998, height: 1.36 };

/** The cut under every wheel, a hair above the face so that the corners' stickers are not on it. */
const BASE = 1.0021;

/** How much further than usual the corners' stickers stay from the wheels. */
const GAP = 0.04;

export const WISDOM: Family = {
  'dayan-wheels-of-wisdom': () => {
    const { cut, radius, height } = WISDOM_SIZES;
    const cuts: Cut[] = [
      ...FACES.map(({ n }) => ({ s: plane(n, cut) })),
      ...FACES.map(({ n }) => ({ s: plane(n, BASE) })),
      ...FACES.flatMap(({ n }, i) => {
        const [u, w] = [X, Y, Z].filter((v) => !v.some((x, k) => x && n[k]));
        return [1, -1].flatMap((s) => [1, -1].map((t): Cut => ({ s: plane(normalize(add(scale(u, s), scale(w, t))), cut), within: [[6 + i, 1]] })));
      }),
    ];
    return {
      ...CUBE, name: 'Wheels of Wisdom', kind: 'Wheel cube', meta: 'DaYan', example: "R wU R' U2", body: [...cubeBody.map((f, i) => ({ ...f, trim: [[cylinder([0, 0, 0], FACES[i].n, radius + GAP), 1]] as const })), ...standing(radius, height, { least: 0.03 })], cuts, look: { ...STICKERS, border: 0.042, corner: 0.03 }, hidden: true, scramble: 40,
      grips: [...layers((n) => plane(n, cut)), ...FACES.map(({ name, label, n }) => grip(`w${name}`, `${label} wheel`, 'Wheels', n, [[plane(n, BASE), 1]], 45, 3))],
      about: 'A 3×3×3 with a large wheel on every face. A layer takes parts of four wheels along; a wheel also turns alone, by eighths, because its star-shaped cuts look the same after each of them.',
    };
  },
};
