/**
 * How mixed a position is, measured the way a solver would see it: everything relative to the way of
 * holding the solved puzzle that agrees best with it.
 *
 * Two kinds of neighbours: a centre and one of its five corners (60 pairs), and two corners at the ends of
 * an edge (30 pairs). A pair is still together when the two have had the same rotation.
 */

import { FACE_COUNT } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';
import { SPOT, type VoidState } from './state';

export interface Pair {
  readonly a: number;
  readonly b: number;
  readonly kind: 'centre-corner' | 'corner-corner';
}

export const PAIRS: readonly Pair[] = (() => {
  const out: Pair[] = [];
  for (let a = 0; a < PIECE_COUNT; a++) {
    for (let b = a + 1; b < PIECE_COUNT; b++) {
      const [p, q] = [PIECES[a], PIECES[b]];
      if (q.kind !== 'corner') continue;
      const shared = p.faces.filter((f) => q.faces.includes(f)).length;
      if (p.kind === 'centre' && shared === 1) out.push({ a, b, kind: 'centre-corner' });
      if (p.kind === 'corner' && shared === 2) out.push({ a, b, kind: 'corner-corner' });
    }
  }
  return out;
})();

export interface Mixing {
  /** Share of the 32 pieces not where (or how) the best-held solved puzzle has them. */
  readonly offHome: number;
  /** Share of each kind of neighbour pair still together. */
  readonly together: Record<Pair['kind'], number>;
  /** Pieces in the largest group still joined as solved. */
  readonly largestChunk: number;
  /** The smallest share of wrong stickers on any side. */
  readonly calmestSide: number;
}

export function measure(state: VoidState): Mixing {
  const { rotation } = state.bestFit(true);
  let off = 0;
  for (let i = 0; i < PIECE_COUNT; i++) if (state.poseIndex(i) !== rotation) off++;

  const parent = Array.from({ length: PIECE_COUNT }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const count = { 'centre-corner': 0, 'corner-corner': 0 };
  const kept = { 'centre-corner': 0, 'corner-corner': 0 };
  for (const { a, b, kind } of PAIRS) {
    count[kind]++;
    if (state.poseIndex(a) !== state.poseIndex(b)) continue;
    kept[kind]++;
    parent[root(a)] = root(b);
  }
  const sizes = new Map<number, number>();
  for (let i = 0; i < PIECE_COUNT; i++) sizes.set(root(i), (sizes.get(root(i)) ?? 0) + 1);

  // wall dots left out: a side is what can be seen on its face
  const wrong = new Array<number>(FACE_COUNT).fill(0);
  const total = new Array<number>(FACE_COUNT).fill(0);
  for (let i = 0; i < PIECE_COUNT; i++) {
    for (const s of PIECES[i].stickers) {
      if (s.kind === 'dot') continue;
      const at = SPOT[state.poseIndex(i) * FACE_COUNT + s.home];
      total[at]++;
      if (at !== SPOT[rotation * FACE_COUNT + s.home]) wrong[at]++;
    }
  }
  return {
    offHome: off / PIECE_COUNT,
    together: {
      'centre-corner': kept['centre-corner'] / count['centre-corner'],
      'corner-corner': kept['corner-corner'] / count['corner-corner'],
    },
    largestChunk: Math.max(...sizes.values()),
    calmestSide: Math.min(...wrong.map((w, f) => w / total[f])),
  };
}
