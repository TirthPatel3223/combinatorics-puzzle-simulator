import { SCRAMBLE_DEFAULT_SEED } from './config';
import { AXIS_ORDER, LAYER_ORDER } from './geometry';
import { HexState, type HexMove, invertMove } from './state';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stops: layers 60, 120, 180 degrees; halves 98.21, 147.80, 180 degrees (see `HALF_STOPS`). */
const STOPS = [1, -1, 2, -2, 3] as const;

export interface ScrambleOptions {
  /** Moves in the walk (a few fewer are played, because a move that undoes the last one is skipped). */
  readonly length?: number;
  /** Share of steps that prefer a layer turn when one is free (layers are always free from a prism). */
  readonly layerBias?: number;
}

/** Enough mixing that an owner would call it scrambled: half the pieces in another layer, most far from home. */
const MIN_LAYER_SHARE = 0.45;
const MIN_DISPLACED_SHARE = 0.65;

function walk(seed: number, length: number, layerBias: number): { moves: HexMove[]; state: HexState } {
  const rnd = mulberry32(seed);
  const state = new HexState();
  const moves: HexMove[] = [];
  let last: HexMove | null = null;
  for (let i = 0; i < length; i++) {
    const free = AXIS_ORDER.filter((a) => state.canTurn(a));
    const layers = free.filter((a) => LAYER_ORDER.includes(a as never));
    const pool = layers.length > 0 && rnd() < layerBias ? layers : free;
    const axis = pool[Math.floor(rnd() * pool.length)];
    const move: HexMove = { axis, steps: STOPS[Math.floor(rnd() * STOPS.length)] };
    if (last && last.axis === move.axis) {
      const inv = invertMove(last);
      if (inv.steps === move.steps) continue; // would undo the previous move
    }
    state.applyMut(move);
    moves.push(move);
    last = move;
  }
  return { moves, state };
}

/**
 * How a jumbling-only puzzle is mixed by hand: a long walk over the turns that are free right now. The
 * layers (`U E D`, every 60 degrees) always line up; the 12 tilted halves only turn at their jumbling stops
 * and, once turned, free some axes and block others, so the walk wanders through jumbled shapes (the
 * crystal look owners describe). Every move is legal when played and the whole walk is undoable.
 *
 * The prism shape is not reachable again except by undoing: only the layer turns preserve it (checked by
 * search in the tests), so a scramble ends jumbled. The walk is retried with the next seed until it moves
 * half of the pieces to another layer and most of them far from home.
 */
export function generateHexScramble(seed = SCRAMBLE_DEFAULT_SEED, opts: ScrambleOptions = {}): HexMove[] {
  const length = opts.length ?? 26;
  const layerBias = opts.layerBias ?? 0.35;
  let best: { moves: HexMove[]; score: number } | null = null;
  for (let attempt = 0; attempt < 24; attempt++) {
    const { moves, state } = walk(seed + attempt * 7919, length, layerBias);
    const { layerChanged, displaced } = state.mixing();
    const n = state.pieces.length;
    const score = Math.min(layerChanged / (MIN_LAYER_SHARE * n), 1) + Math.min(displaced / (MIN_DISPLACED_SHARE * n), 1);
    if (!best || score > best.score) best = { moves, score };
    if (score >= 2 && moves.length >= 16) return moves;
  }
  return best!.moves;
}
