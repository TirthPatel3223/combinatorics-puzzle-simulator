import { type AxisFaceId } from './config';
import { type AppliedTurn, formatTurns, parseTurns, resolveTurn } from './notation';
import { InsanityState } from './state';

/**
 * Quuador's 11-move edge-swap parity algorithm from TwistyPuzzles forum:
 * swaps a pair of long edges and two short-edge/corner groups while returning to cubic shape.
 */
export const QUUADOR_EDGE_SWAP = "U'R RU U'R R'D F'U UF F'D D'F F'U Uc Dc";

/**
 * LinerPZ's 16-move 2-corner orientation twist (solved-cube start, rotates only the 2 polar corners):
 * `[F' U B' U' F U B U2] x 2` expressed unambiguously in Quuador target notation in (L, U, R).
 */
export const LINERPZ_CORNER_TWIST = "L'U UR R'U U'L LU UR RU Uc L'U UR R'U U'L LU UR RU Uc";

export interface Scramble {
  readonly turns: AppliedTurn[];
  readonly text: string;
  readonly state: InsanityState;
}

function mul32(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a legal jumbling scramble of `length` moves.
 * Prefers unlocked axes that aren't the immediately preceding axis and stops that unlock further
 * turns so the scramble avoids early self-bandaging dead ends.
 */
export function generateScramble(length = 24, seed = (Math.random() * 0xffffffff) >>> 0): Scramble {
  const rand = mul32(seed);
  const state = InsanityState.solved();
  const turns: AppliedTurn[] = [];
  let prevAxis: AxisFaceId | null = null;

  for (let step = 0; step < length; step++) {
    const free = state.freeAxes();
    const candidates: Array<{ turn: AppliedTurn; weight: number }> = [];

    for (const ax of free) {
      if (ax === prevAxis && free.length > 1) continue;
      for (const dir of [1, -1] as const) {
        const stops = state.stops(ax, dir);
        for (const s of stops) {
          // Slightly favor stops that unlock another axis or mix deeper, keeping turns varied
          const weight = 1 + s.unlocks.length * 2 + (s.index <= 2 ? 1 : 0);
          candidates.push({
            turn: { axis: ax, dir, angle: s.angle, stopIndex: s.index },
            weight,
          });
        }
      }
    }

    if (candidates.length === 0) break;

    let total = 0;
    for (const c of candidates) total += c.weight;
    let r = rand() * total;
    let chosen = candidates[candidates.length - 1].turn;
    for (const c of candidates) {
      r -= c.weight;
      if (r <= 0) {
        chosen = c.turn;
        break;
      }
    }

    state.apply(chosen, false);
    turns.push(chosen);
    prevAxis = chosen.axis;
  }

  return { turns, text: formatTurns(turns), state };
}

/** Convenience helper to execute a notation string from solved (or given state). */
export function runAlgorithm(alg: string, start = InsanityState.solved()): { state: InsanityState; turns: AppliedTurn[] } {
  const parsed = parseTurns(alg);
  if (!parsed.ok) throw new Error(parsed.error);
  const st = start.clone();
  const turns: AppliedTurn[] = [];
  for (const n of parsed.turns) {
    const r = resolveTurn(st, n);
    if (!r.ok) {
      const done = formatTurns(turns);
      throw new Error(
        `Blocked at step ${turns.length} (${n.axis}): ${r.reason} (free: ${st.freeAxes().join(',') || 'none'}; done: ${done})`,
      );
    }
    st.apply(r.turn, false);
    turns.push(r.turn);
  }
  return { state: st, turns };
}
