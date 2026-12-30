/** Every puzzle's description, from its family's list. A cube is [-1, 1]^3: one unit is half an edge. */

import { AXIS_BALLS } from './families/axisballs';
import { BERMUDA } from './families/bermuda';
import { BERMUDA_MINXES } from './families/bermudaminx';
import { BIRDS } from './families/birds';
import { CAGES } from './families/cage';
import { CRAZY_TETRAS } from './families/crazytetra';
import { CHEESES } from './families/cheeses';
import { COPTERS } from './families/copters';
import { CRAZY } from './families/crazy';
import { CRAZY_BODIES } from './families/crazy332';
import { CRAZY_SHAPED_CUBES } from './families/crazycubes';
import { CRAZY_OCTA } from './families/crazyocta';
import { CRAZY_PENTA } from './families/crazypenta';
import { CRAZY_SOLIDS } from './families/crazysolids';
import { DEEP } from './families/deep';
import { FENZ } from './families/fenz';
import { WAR_DRUMS } from './families/drums';
import { FRUITS } from './families/fruits';
import { DIAMOND } from './families/diamond';
import { HEART_CUBES } from './families/hearts';
import { HEXADECAGONS } from './families/hexadecagons';
import { HOLLOW } from './families/hollow';
import { MORPHOS } from './families/morpho';
import { POCKET } from './families/pocket';
import { NEW_BODIES } from './families/newbodies';
import { ODDITIES } from './families/oddities';
import { POLYGONS } from './families/polygons';
import { SHAPES } from './families/shapes';
import { SHELLS } from './families/shells';
import { SLOPPY } from './families/sloppy';
import { SOLIDS } from './families/solids';
import { TIME_WHEELS } from './families/timewheels';
import { TWISTED } from './families/twists';
import { WHEELS } from './families/wheels';
import { WISDOM } from './families/wisdom';
import { TWOS } from './families/twos';
import type { AssortedId } from './ids';
import type { Family } from './kit';
import type { Spec } from './spec';

export const FAMILIES: readonly Family[] = [BERMUDA, BERMUDA_MINXES, WHEELS, TIME_WHEELS, SOLIDS, SHAPES, HEXADECAGONS, WISDOM, HOLLOW, DEEP, POLYGONS, CRAZY_OCTA, CRAZY_PENTA, CRAZY_SOLIDS, CRAZY_SHAPED_CUBES, CRAZY_BODIES, CRAZY, COPTERS, HEART_CUBES, MORPHOS, CHEESES, CRAZY_TETRAS, POCKET, TWOS, TWISTED, BIRDS, CAGES, SHELLS, ODDITIES, FENZ, WAR_DRUMS, SLOPPY, AXIS_BALLS, NEW_BODIES, FRUITS, DIAMOND];

const known = new Map<AssortedId, Spec>();
export function specOf(id: AssortedId): Spec {
  let s = known.get(id);
  if (!s) {
    const make = FAMILIES.map((f) => f[id]).find((f) => f);
    if (!make) throw new Error(`No description of ${id}`);
    known.set(id, (s = { id, ...make() }));
  }
  return s;
}

