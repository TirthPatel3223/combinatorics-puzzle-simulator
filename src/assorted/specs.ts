/** Every puzzle's description, from its family's list. A cube is [-1, 1]^3: one unit is half an edge. */

import { BERMUDA } from './families/bermuda';
import { TIME_WHEELS } from './families/timewheels';
import { WHEELS } from './families/wheels';
import type { AssortedId } from './ids';
import type { Family } from './kit';
import type { Spec } from './spec';

const FAMILIES: readonly Family[] = [BERMUDA, WHEELS, TIME_WHEELS];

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

