/** The ZePuzzles Devil Fruits: sculpted shells round a small 2x2x2, with a stem on one of its corners. */

import { type Draft, type Family, CUBE_GROUP, CUBE_VIEWS, HALVES, X, Y, Z, aim, cutsOf } from '../kit';
import type { Vec3 } from '../../puzzle/vec';
import { ball, plane } from '../surface';
import { petalled, swirled } from './fruitshapes';

/** Every place on the shell looks different: a corner that is turned on the spot is not solved. */
const place = (p: Vec3): number => {
  const [x, y, z] = p.map(Math.abs);
  return 3 * ((p[0] > 0 ? 1 : 0) + (p[1] > 0 ? 2 : 0) + (p[2] > 0 ? 4 : 0)) + (x > y && x > z ? 0 : y > z ? 1 : 2);
};

const fruit = (sculpt: NonNullable<Draft['sculpt']>, text: Pick<Draft, 'name' | 'meta' | 'about'>, views: Draft['views']): Draft => ({
  ...text, kind: '2×2 mod',
  body: [{ s: ball([0, 0, 0], 1), color: 0 }], colors: sculpt.colors, sculpt, dye: place,
  cuts: cutsOf(plane(X, 0), plane(Y, 0), plane(Z, 0)), grips: HALVES, group: CUBE_GROUP, views,
  look: { plastic: '#17181b', border: 0, corner: 0, round: 0.02, skin: 'paint' },
  scramble: 20, example: "R U R' U'",
});

export const FRUITS: Family = {
  'zepuzzles-devil-fruit-2x2-v1': () => fruit(swirled(), {
    name: 'Devil Fruit 2×2 V1', meta: 'ZePuzzles · 52 mm',
    about: 'A 2×2×2 inside a purple fruit covered in swirls, with a green stem on one corner. It turns as any 2×2×2 and always stays round; no two places look the same, so the swirls have to run on across every cut.',
  }, CUBE_VIEWS),
  'zepuzzles-devil-fruit-2x2-v2': () => fruit(petalled(), {
    name: 'Devil Fruit 2×2 V2', meta: 'ZePuzzles · 52 mm',
    about: 'A 2×2×2 inside a pink fruit of spotted petals, with a yellow flower on opposite sides and a green stem on one corner. A cut runs right through both flowers. It turns as any 2×2×2; the petals have to run on across every cut.',
  }, { ...CUBE_VIEWS, corner: { dir: aim(30, -14), up: Y } }),
};
