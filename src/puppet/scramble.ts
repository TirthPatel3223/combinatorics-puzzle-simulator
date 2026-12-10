import { mulberry32 } from '../puzzle/moves';
import { type PuppetVariantId } from './config';
import { formatAlgorithm, oppositeFace, parseAlgorithm } from './notation';
import { type PuppetMove, PuppetState } from './state';

/**
 * Verified physical algorithms from V. Nardozza (viXra:2201.0038v3, Section 11):
 * Held with Main Block (MB) at FLD for V1 (in standard colors: W-G-O at FLD),
 * and MB at FRD (standard colors) or FLD for V2.
 */
export const V1_BB_SWAP = "R U2 R' U R' B' U2 R2 U' B'";
export const V1_LB_SWAP = "U2 R B2 R' B R B2 R2 U R U";
export const V1_EDGE_5CYC = "Rw U Rw' Uw' R' Uw' R' Uw R Uw";
export const V2_EDGE_CW = "M2 U' M U2 M' U' M2";
export const V2_EDGE_FLIP = "M U M' U2 M U M'";

export interface PuppetScramble {
  readonly moves: readonly PuppetMove[];
  readonly text: string;
}

/** Execute a parsed algorithm string against `state`, validating every turn physically. */
export function runAlgorithm(
  state: PuppetState,
  algText: string,
): { ok: true; applied: PuppetMove[] } | { ok: false; error: string; stepIndex?: number } {
  const parsed = parseAlgorithm(algText);
  if (!parsed.ok) return parsed;
  const trial = state.clone();
  const applied: PuppetMove[] = [];
  for (let i = 0; i < parsed.tokens.length; i++) {
    const tok = parsed.tokens[i];
    const chk = trial.checkTurn(tok.axis, tok.turns, tok.layerMode);
    if (!chk.ok) {
      return {
        ok: false,
        error: `Move #${i + 1} (${tok.axis}) is ${chk.reason === 'straddle' ? 'bandaged' : 'blocked by collision'}`,
        stepIndex: i,
      };
    }
    trial.apply(chk.move, false);
    applied.push(chk.move);
  }
  // Commit to original state
  for (const m of applied) state.apply(m, false);
  return { ok: true, applied };
}

/** Generate a seeded random legal scramble that avoids immediate backtracks and achieves shapeshift. */
export function generatePuppetScramble(
  variant: PuppetVariantId,
  seed: number,
  length = 24,
): PuppetScramble {
  const rng = mulberry32(seed);
  const state = PuppetState.solved(variant);
  const moves: PuppetMove[] = [];

  for (let step = 0; step < length; step++) {
    const all = state.legalMoves(true, variant === 'v2');
    const prev = moves[moves.length - 1];
    const filtered = all.filter((m) => {
      if (!prev) return true;
      if (m.axis === prev.axis && m.layers.length === prev.layers.length) return false;
      if (m.axis === oppositeFace(prev.axis) && rng() < 0.4) return false;
      return true;
    });
    const pool = filtered.length > 0 ? filtered : all;
    // Slightly bias toward 90° turns to produce interesting shapeshifts
    const weighted: PuppetMove[] = [];
    for (const m of pool) {
      weighted.push(m);
      if (Math.abs(m.turns) === 1) weighted.push(m);
    }
    const chosen = weighted[Math.floor(rng() * weighted.length)];
    state.apply(chosen, false);
    moves.push(chosen);
  }

  return { moves, text: formatAlgorithm(moves) };
}
