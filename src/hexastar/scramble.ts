import { HexState, type HexMove } from './state';
import { type AxisId, HALF_ORDER, LAYER_ORDER } from './geometry';
import { SCRAMBLE_DEFAULT_SEED } from './config';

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

const LAYER_STEPS = [2, -2, 4, -4, 6] as const; // 60, -60, 120, -120, 180 degrees (all line up)
const CAP_STEPS = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6] as const;

export interface ScrambleOptions {
  /** Layer moves played while the puzzle is still a prism. */
  readonly layerMoves?: number;
  /** Jumbling half turns played at the end (the crystal shape). */
  readonly jumbleMoves?: number;
}

/**
 * How the Hexastar is mixed by hand: the layer turns (`U`, `E`, `D`, every 60 degrees) keep the prism
 * shape, so they mix first; the tilted halves only turn freely while no piece straddles
 * their cut, so they come last and leave the puzzle jumbled (the crystal look owners describe).
 * Every move is legal when played.
 */
export function generateHexScramble(seed = SCRAMBLE_DEFAULT_SEED, opts: ScrambleOptions = {}): HexMove[] {
  const rnd = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
  const layerMoves = opts.layerMoves ?? 24;
  const jumbleMoves = opts.jumbleMoves ?? 3;
  const state = new HexState();
  const moves: HexMove[] = [];

  let last: AxisId | null = null;
  for (let i = 0; i < layerMoves; i++) {
    let axis = pick(LAYER_ORDER);
    if (axis === last) axis = pick(LAYER_ORDER.filter((a) => a !== last));
    const move: HexMove = { axis, steps: pick(LAYER_STEPS) };
    state.applyMut(move);
    moves.push(move);
    last = axis;
  }

  // Jumbling tail: free halves, played one after another. After the first, only the halves whose cut
  // no turned piece straddles are left, so the walk stays legal by construction.
  let lastHalf: AxisId | null = null;
  for (let i = 0; i < jumbleMoves; i++) {
    const free = HALF_ORDER.filter((a) => a !== lastHalf && state.canTurn(a));
    if (free.length === 0) break;
    const axis = pick(free);
    const move: HexMove = { axis, steps: pick(CAP_STEPS) };
    state.applyMut(move);
    moves.push(move);
    lastHalf = axis;
  }
  return moves;
}
