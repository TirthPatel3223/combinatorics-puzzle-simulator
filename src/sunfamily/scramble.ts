import { mulberry32 } from '../puzzle/moves';
import { SCRAMBLE } from './config';
import { type Model, type Move, SunState } from './state';

export interface ScrambleStep {
  readonly move: Move;
  /** The pieces the turn carries (saves finding them again). */
  readonly moving: readonly number[];
}

const PLAIN = [2, -2, 4, -4];
const ODD = [1, -1, 3, -3];

export function scramble(model: Model, seed: number, length = 150): ScrambleStep[] {
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const { faces } = model.geometry;
  const all = faces.map((_, f) => f);
  const state = SunState.solved(model);
  const out: ScrambleStep[] = [];
  let last = -1;

  /** Turn a random one of `among` by one of `ks`; returns the face, or -1 if none will do. */
  const turn = (among: readonly number[], ks: readonly number[]): number => {
    if (out.length >= length) return -1;
    let pool = among.filter((f) => f !== last && state.canTurn(f));
    while (pool.length) {
      const move: Move = { face: pick(pool), k: pick(ks) };
      const next = state.clone();
      const moving = next.apply(move)!;
      if (next.freeFaces().length >= SCRAMBLE.minFreeFaces) {
        state.carry(move, moving);
        out.push({ move, moving });
        last = move.face;
        return move.face;
      }
      pool = pool.filter((f) => f !== move.face);
    }
    last = -1;
    return -1;
  };

  while (out.length < length) {
    turn(all, PLAIN);
    const face = turn(all, ODD);
    if (face < 0) continue;
    let near = faces[face].neighbours.map((n) => n.face);
    for (let i = 0; i < 2; i++) {
      const g = turn(near, PLAIN);
      near = near.filter((f) => f !== g);
    }
  }
  return out;
}
