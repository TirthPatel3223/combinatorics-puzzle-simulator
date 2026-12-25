/**
 * Scrambling: random turns, played one by one from solved and all listed. Each turns one of the 20 corners a
 * third of a circle either way, its outer layer (A) or its inner layer (2A). Nothing ever blocks, so no
 * search is needed; tools/curvydino4/mixing.gen.ts measures how far it mixes and sets the length.
 *
 * No turn undoes or merges with an earlier one: a layer comes up again only after a turn that shares pieces
 * with it. Two outer layers never share any; other layers do when their corners are joined by an edge.
 */

import { TIMING } from './config';
import { AXIS_COUNT, EDGE_NEIGHBOURS, type Move } from './geometry';

export type Rng = () => number;

const commute = (a: Move, b: Move): boolean =>
  !EDGE_NEIGHBOURS[a.axis].includes(b.axis) || (a.layer === 'outer' && b.layer === 'outer');

export function scrambleMoves(rng: Rng = Math.random, turns: number = TIMING.scrambleTurns): Move[] {
  const out: Move[] = [];
  while (out.length < turns) {
    const move: Move = { axis: Math.floor(rng() * AXIS_COUNT), layer: rng() < 0.5 ? 'outer' : 'inner', k: rng() < 0.5 ? 1 : -1 };
    let idle = false;
    for (let i = out.length - 1; i >= 0 && !idle; i--) {
      if (out[i].axis === move.axis && out[i].layer === move.layer) idle = true;
      else if (!commute(out[i], move)) break;
    }
    if (!idle) out.push(move);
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
