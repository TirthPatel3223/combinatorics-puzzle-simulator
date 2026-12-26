/** The solid a puzzle is cut from: a union of parts, each bounded by some of the faces, less the hollows. */

import type { Vec3 } from '../puzzle/vec';
import type { Face, Spec } from './spec';
import { gap } from './surface';

type Solid = Pick<Spec, 'body' | 'holes'>;

const memo = new WeakMap<readonly Face[], readonly (readonly number[])[][]>();
/** The faces of every part: of the outer body, and of what is inside a shell. */
export function partsOf(body: readonly Face[], inner = false): readonly (readonly number[])[] {
  let known = memo.get(body);
  if (!known) {
    known = [false, true].map((side) => {
      const own = [...body.keys()].filter((i) => !!body[i].inner === side);
      return [...new Set(own.map((i) => body[i].part ?? 0))].map((k) => own.filter((i) => (body[i].part ?? 0) === k));
    });
    memo.set(body, known);
  }
  return known[inner ? 1 : 0];
}

/** How far a point is outside the body (negative inside), and the face it is nearest to; hollows do not count. */
export function outsideBy({ body }: Solid, p: Vec3, inner = false): { readonly d: number; readonly face: number } {
  let d = Infinity;
  let face = 0;
  for (const part of partsOf(body, inner)) {
    let top = -Infinity;
    let on = part[0];
    for (const i of part) {
      const h = gap(body[i].s, p);
      if (h > top) [top, on] = [h, i];
    }
    if (top < d) [d, face] = [top, on];
  }
  return { d, face };
}

export const inHole = ({ holes }: Solid, p: Vec3, margin = 0): boolean => !!holes?.some((h) => gap(h, p) < margin);
