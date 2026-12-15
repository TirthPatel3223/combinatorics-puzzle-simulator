import { mulberry32 } from '../puzzle/moves';
import { type SliceId } from './geometry';
import { type MixupMove } from './notation';
import { scrambleSonMum4 } from './sonmum4Scramble';
import { WING_SWAP_MOVES } from './sonmumScramble';
import { type MixupState } from './state';

/**
 * Scrambler for the MF8 Son-Mum 4x4 V2.
 *
 * The V2 is the 4x4 V1 with every wing cell cut into a pentagon wing and a wedge (`sonmum4v2.ts`), so a scramble has to
 * pull three kinds of groups apart: the 16-cell son blocks (the V1 algorithms), the two wings of an edge, and now the wedges
 * from their wings.
 *
 * The wedge plane is the one of the 3x3 V2, and so is the mechanism that frees it: a wedge only leaves its wing after an
 * edge has been taken through a face centre and carried back across an edge position (QBAndo's video sequence for the 3x3 V2,
 * `E R U' R' E' F E`, then R / M / F / S; tested on this model in tests/mixup/sonmum4v2.test.ts).  A lone split wedge never
 * comes back to cube shape, so the 3x3 V2's two-edge swaps (27 moves, `WING_SWAP_MOVES`) are used: they are legal here and each
 * leaves two wedges traded between wings.  Phase 1 plays them after 0-2 loose outer turns (so they reach other edges)
 * until 16 of the 24 wedges are off their wings; phase 2 is the 4x4 V1 scramble (separating algorithms, then a shape-shifting
 * finale).  The result is a seeded list of real legal turns.
 */

export const SONMUM4V2_WEDGE_TARGET = 16;

/** Wedges (of 24) that no longer move with their own wing. */
export function wedgesApart(state: MixupState): number {
  const idx = new Map<string, number>();
  state.pieces.forEach((p, i) => idx.set(p.label, i));
  let apart = 0;
  state.pieces.forEach((p, i) => {
    if (p.kind !== 'wedge') return;
    const wing = idx.get(p.label.replace('Wedge-', 'Wing-'))!;
    if (state.getOrientationIndex(i) !== state.getOrientationIndex(wing)) apart++;
  });
  return apart;
}

function isCube(state: MixupState): boolean {
  for (let i = 0; i < state.pieces.length; i++) {
    if (!state.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) return false;
  }
  return true;
}

export function scrambleSonMum4V2(state: MixupState, moveCount?: number, seed = 0x517ed3a1): MixupMove[] {
  // a short fixed count stays a plain cube-shaped scramble (no 27-move wedge swaps)
  if (moveCount !== undefined) return scrambleSonMum4(state, moveCount, seed);
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const applied: MixupMove[] = [];
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const outer: readonly SliceId[] = ['U', 'D', 'R', 'L', 'F', 'B'];

  const propose = (from: MixupState): { moves: MixupMove[]; after: MixupState } | null => {
    const t = from.clone();
    const moves: MixupMove[] = [];
    for (let k = Math.floor(rng() * 3); k > 0; k--) {
      const m = { slice: pick(outer), steps: pick([1, -1, 2]) };
      if (!t.tryTurn(m.slice, m.steps)) return null;
      moves.push(m);
    }
    for (const m of pick(WING_SWAP_MOVES)) {
      if (!t.tryTurn(m.slice, m.steps)) return null;
      moves.push(m);
    }
    return isCube(t) ? { moves, after: t } : null;
  };

  for (let round = 0; round < 60 && wedgesApart(state) < SONMUM4V2_WEDGE_TARGET; round++) {
    let best: { moves: MixupMove[]; after: MixupState } | null = null;
    let bestScore = -Infinity;
    for (let tries = 0; tries < 6; tries++) {
      const cand = propose(state);
      if (!cand) continue;
      const sc = wedgesApart(cand.after) + rng() * 0.5;
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
      }
    }
    if (!best) continue;
    for (const m of best.moves) {
      state.turn(m.slice, m.steps);
      applied.push(m);
    }
  }
  applied.push(...scrambleSonMum4(state, undefined, seed));
  return applied;
}
