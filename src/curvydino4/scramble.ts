/**
 * Scrambling: random turns, played one by one from solved and all listed. Each turns one of the 20 corners a
 * third of a circle either way, its outer layer (A) or its inner layer (2A). Nothing ever blocks, so no
 * search is needed; tools/curvydino4/mixing.gen.ts measures how far it mixes and sets the length.
 *
 * The 40 layers are dealt like a shuffled pack of cards, again and again, so none is left out: with free
 * choices a corner of the puzzle now and then stayed almost whole.
 *
 * No turn undoes or merges with an earlier one: a layer comes up again only after a turn that shares pieces
 * with it. Two outer layers never share any; other layers do when their corners are joined by an edge.
 */

import { TIMING } from './config';
import { AXIS_COUNT, EDGE_NEIGHBOURS, type Move } from './geometry';

export type Rng = () => number;

const commute = (a: Move, b: Move): boolean =>
  !EDGE_NEIGHBOURS[a.axis].includes(b.axis) || (a.layer === 'outer' && b.layer === 'outer');

/** Is the layer of `move` turned already, with nothing since that shares a piece with it? */
function idle(out: readonly Move[], move: Move): boolean {
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].axis === move.axis && out[i].layer === move.layer) return true;
    if (!commute(out[i], move)) return false;
  }
  return false;
}

export function scrambleMoves(rng: Rng = Math.random, turns: number = TIMING.scrambleTurns): Move[] {
  const out: Move[] = [];
  let deck: Move[] = [];
  while (out.length < turns) {
    let at = deck.findIndex((m) => !idle(out, m));
    if (at < 0) {
      // Deal the 40 layers again, behind any that could not be used yet.
      const fresh = Array.from({ length: 2 * AXIS_COUNT }, (_, i): Move => ({ axis: i >> 1, layer: i & 1 ? 'inner' : 'outer', k: rng() < 0.5 ? 1 : -1 }));
      for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
      }
      deck = [...deck, ...fresh];
      at = deck.findIndex((m) => !idle(out, m));
    }
    out.push(...deck.splice(at, 1));
  }
  return out;
}

/** A small seeded generator for tests and reproducible scrambles. */
export function seeded(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}
