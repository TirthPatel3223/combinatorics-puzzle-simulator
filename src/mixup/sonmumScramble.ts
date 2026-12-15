import { mulberry32 } from '../puzzle/moves';
import { type SliceId } from './geometry';
import { type MixupMove } from './notation';
import { type MixupState } from './state';

/**
 * Son-Mum V2 scramble. The solved cube cannot be mixed by plain face turns: the 9-cell son blocks and the three pieces of
 * every edge (bar + two wings) only come apart after a 45° middle turn has carried them out of line, so the scramble is
 * built from conjugates, as MrUK's tutorial describes it:
 *
 *   [45° middle turn(s)] [outer / middle turns on the shifted pieces] [the 45° turns undone, last first]
 *
 * Each conjugate returns the puzzle to cube shape (every piece axis-aligned) and is accepted only if all of its moves are
 * legal and it increases a mixing score, so the walk keeps pulling the groups apart until every son block and every edge
 * triple is split and all piece types sit scattered over their own positions.
 *
 * Wings need a deeper conjugate. A wing comes off its bar only while the edge lies across an edge position (QBAndo's
 * "giro extra": E R U' R' E' F E, then R), and a lone wing can only get back to cube shape inside another bar, so two edges
 * trade wings at once:
 *
 *   [edge 1 into the F centre, turned] [edge 2 into the R centre, turned] E45 [half turn: swaps their outer parts] E45'
 *   [edge 2 back] [edge 1 back]
 *
 * (27 moves, found by tools/sonmum/wing_swap.gen.ts). Run after a few random outer turns, and turned about the vertical
 * axis, it reaches every edge.
 */

/** Two-edge wing swaps from solved: setup1 setup2 E [half turn] E' setup2' setup1' (tools/sonmum/wing_swap.gen.ts). */
const WING_SWAPS: readonly string[] = [
  "E R U' R' E' F E B U' B' E' R E R2 E' R' E B U B' E' F' E R U R' E'",
  "E R U' R' E' F E B U' B' E' R E' F2 E R' E B U B' E' F' E R U R' E'",
  "E R U' R' E' F E B U' B' E' R' E R2 E' R E B U B' E' F' E R U R' E'",
  "E R U' R' E' F E F U' F' E' L E F2 E' L' E F U F' E' F' E R U R' E'",
  "E R U' R' E' F E F U' F' E' L E' L2 E L' E F U F' E' F' E R U R' E'",
  "E R U' R' E' F E F U' F' E' L E' M4 E L' E F U F' E' F' E R U R' E'",
  "E R U' R' E' F' E B U' B' E' R E R2 E' R' E B U B' E' F E R U R' E'",
  "E R U' R' E' F' E F U' F' E' L' E' L2 E L E F U F' E' F E R U R' E'",
];

/** Whole-cube quarter turn about the vertical axis applied to move names (F -> R -> B -> L); U, D, E keep their names. */
const TURN_Y: Partial<Record<SliceId, SliceId>> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D', E: 'E', M: 'S', S: 'M' };

function parseAlg(alg: string): MixupMove[] {
  return alg.split(' ').map((t) => {
    const slice = t[0] as SliceId;
    const rest = t.slice(1);
    const n = rest.replace("'", '') === '' ? 1 : Number(rest.replace("'", ''));
    return { slice, steps: rest.endsWith("'") ? -n : n };
  });
}

/** The wing swaps in all four turns about the vertical axis (M4 maps to S4, a half turn either way). */
export const WING_SWAP_MOVES: readonly (readonly MixupMove[])[] = WING_SWAPS.flatMap((alg) => {
  const base = parseAlg(alg);
  const out: MixupMove[][] = [];
  let cur = base;
  for (let k = 0; k < 4; k++) {
    out.push(cur);
    cur = cur.map((m) => ({ slice: TURN_Y[m.slice]!, steps: m.steps }));
  }
  return out;
});

export interface SonMumMixing {
  /** Wings that no longer move with their original bar, of 24. */
  readonly wingsApart: number;
  /** Son blocks whose 9 cells show at least 3 distinct orientations, of 6. */
  readonly sonsSplit: number;
  /** Son cells (54) whose orientation differs from their block's centre. */
  readonly sonCellsApart: number;
  /** True when every piece is axis-aligned (the puzzle is a cube again). */
  readonly cubic: boolean;
}

function isAxisAligned(m: readonly number[]): boolean {
  return m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6);
}

export function sonMumMixing(state: MixupState): SonMumMixing {
  const orient = new Map<string, number>();
  state.pieces.forEach((p, i) => orient.set(p.label, state.getOrientationIndex(i)));
  let wingsApart = 0;
  let sonCellsApart = 0;
  const faceOrients = new Map<string, Set<number>>();
  let cubic = true;
  state.pieces.forEach((p, i) => {
    if (!isAxisAligned(state.getPieceMatrix(i))) cubic = false;
    if (p.kind === 'sm-wing') {
      const bar = orient.get(`Edge-${p.label.split('-')[1].slice(0, 2)}`);
      if (bar !== state.getOrientationIndex(i)) wingsApart++;
    } else if (p.kind === 'sm-center' || p.kind === 'sm-son-edge' || p.kind === 'sm-son-corner') {
      const face = p.label.split('-')[p.kind === 'sm-center' ? 1 : 1];
      const set = faceOrients.get(face) ?? new Set<number>();
      set.add(state.getOrientationIndex(i));
      faceOrients.set(face, set);
      const centre = orient.get(`Center-${face}`);
      if (centre !== state.getOrientationIndex(i)) sonCellsApart++;
    }
  });
  let sonsSplit = 0;
  for (const set of faceOrients.values()) if (set.size >= 3) sonsSplit++;
  return { wingsApart, sonsSplit, sonCellsApart, cubic };
}

function score(m: SonMumMixing): number {
  return m.wingsApart * 3 + m.sonsSplit * 6 + m.sonCellsApart;
}

/** Wings apart a scramble aims for (of 24). */
export const SONMUM_WING_TARGET = 16;

/** Moves in the shape-shifting finale of a full scramble. */
export const SONMUM_FINALE_MOVES = 18;

export interface SonMumOrbitMix {
  /** Pieces that are not axis-aligned (the puzzle is out of cube shape). */
  readonly misaligned: number;
  /** Pieces whose nearest solved position belongs to another kind of piece (an edge in a centre, a son cell in an edge slot...). */
  readonly crossOrbit: number;
}

/** How far the puzzle is shape-shifted and how many pieces sit in other orbits' places. */
export function sonMumOrbitMix(state: MixupState): SonMumOrbitMix {
  const home = state.pieces.map((p) => p.poly.centroid);
  let misaligned = 0;
  let crossOrbit = 0;
  state.pieces.forEach((p, i) => {
    if (!isAxisAligned(state.getPieceMatrix(i))) misaligned++;
    const c = state.worldCentroid(i);
    let best = Infinity;
    let kind = p.kind;
    home.forEach((h, j) => {
      const d = (c[0] - h[0]) ** 2 + (c[1] - h[1]) ** 2 + (c[2] - h[2]) ** 2;
      if (d < best) {
        best = d;
        kind = state.pieces[j].kind;
      }
    });
    if (kind !== p.kind) crossOrbit++;
  });
  return { misaligned, crossOrbit };
}

/**
 * Full scramble, mutating `state` and returning the legal moves applied, in order. With `finale` > 0 it ends with that many
 * shape-shifting moves (mostly 45° middle turns, each the best of a few legal candidates for pieces out of line and in other
 * orbits' places), so the scrambled puzzle is not a cube.
 */
export function scrambleSonMum(
  state: MixupState,
  minMacros = 24,
  seed = 0x5a17,
  maxMacros = 400,
  finale = 0,
): MixupMove[] {
  const rng = mulberry32(seed);
  const applied: MixupMove[] = [];
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const mids: readonly SliceId[] = ['E', 'M', 'S'];

  /** One random conjugate on a clone; null if any move is blocked or the cube does not end up cubic. */
  const propose = (from: MixupState): { moves: MixupMove[]; after: MixupState } | null => {
    const t = from.clone();
    const moves: MixupMove[] = [];
    const undo: MixupMove[] = [];
    const go = (slice: SliceId, steps: number, is45: boolean): boolean => {
      if (!t.tryTurn(slice, steps)) return false;
      moves.push({ slice, steps });
      if (is45) undo.unshift({ slice, steps: -steps });
      return true;
    };
    const first = pick(mids);
    if (!go(first, pick([1, -1, 3, -3]), true)) return null;
    const inner = 1 + Math.floor(rng() * 4);
    for (let k = 0; k < inner; k++) {
      const legal = t.slices.filter((s) => t.checkTurn(s.id, 1).ok);
      if (legal.length === 0) break;
      const s = pick(legal);
      if (s.stepOrder === 4) {
        if (!go(s.id, pick([1, -1, 2]), false)) return null;
      } else if (rng() < 0.5) {
        if (!go(s.id, pick([1, -1, 3, -3]), true)) return null;
      } else if (!go(s.id, pick([2, -2, 4]), false)) {
        return null;
      }
    }
    for (const u of undo) {
      if (!t.tryTurn(u.slice, u.steps)) return null;
      moves.push(u);
    }
    if (!sonMumMixing(t).cubic) return null;
    return { moves, after: t };
  };

  /** A wing swap after 0-2 random outer turns (so it lands on other edges); null if blocked or not cube-shaped after. */
  const proposeWingSwap = (from: MixupState): { moves: MixupMove[]; after: MixupState } | null => {
    const t = from.clone();
    const moves: MixupMove[] = [];
    const outer: readonly SliceId[] = ['U', 'D', 'R', 'L', 'F', 'B'];
    const pre = Math.floor(rng() * 3);
    for (let k = 0; k < pre; k++) {
      const m = { slice: pick(outer), steps: pick([1, -1, 2]) };
      if (!t.tryTurn(m.slice, m.steps)) return null;
      moves.push(m);
    }
    for (const m of pick(WING_SWAP_MOVES)) {
      if (!t.tryTurn(m.slice, m.steps)) return null;
      moves.push(m);
    }
    if (!sonMumMixing(t).cubic) return null;
    return { moves, after: t };
  };

  let mixing = sonMumMixing(state);
  for (let macro = 0; macro < maxMacros; macro++) {
    const wingsDone = mixing.wingsApart >= SONMUM_WING_TARGET || minMacros === 0;
    if (macro >= minMacros && mixing.sonsSplit === 6 && mixing.sonCellsApart >= 44 && wingsDone) break;
    // best of a few random conjugates: keeps the walk moving toward separated groups. Every other round is a wing swap
    // until enough wings are off their bars.
    const wingRound = !wingsDone && macro % 2 === 1;
    let best: { moves: MixupMove[]; after: MixupState } | null = null;
    let bestScore = -Infinity;
    for (let tries = 0; tries < (wingRound ? 6 : 14); tries++) {
      const cand = wingRound ? proposeWingSwap(state) : propose(state);
      if (!cand) continue;
      const sc = score(sonMumMixing(cand.after)) + rng() * 0.5;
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
    mixing = sonMumMixing(state);
  }

  // Finale: shape-shift. Odd 45° middle turns throw the puzzle out of cube shape; outer turns between them carry the
  // shifted pieces into other orbits' places.
  const finaleScore = (t: MixupState): number => {
    const o = sonMumOrbitMix(t);
    return o.crossOrbit * 2 + o.misaligned;
  };
  let last: SliceId | null = null;
  for (let k = 0; k < finale; k++) {
    let best: { m: MixupMove; after: MixupState } | null = null;
    let bestScore = -Infinity;
    const legal = state.slices.filter((s) => s.id !== last && state.checkTurn(s.id, 1).ok);
    for (let tries = 0; tries < 10 && legal.length > 0; tries++) {
      const mid = legal.filter((s) => s.stepOrder === 8);
      const s = mid.length > 0 && rng() < 0.6 ? pick(mid) : pick(legal);
      const m = { slice: s.id, steps: s.stepOrder === 4 ? pick([1, -1, 2]) : pick([1, -1, 3, -3]) };
      const t = state.clone();
      if (!t.tryTurn(m.slice, m.steps)) continue;
      const sc = finaleScore(t) + rng() * 0.5;
      if (sc > bestScore) {
        bestScore = sc;
        best = { m, after: t };
      }
    }
    if (!best) break;
    state.turn(best.m.slice, best.m.steps);
    applied.push(best.m);
    last = best.m.slice;
  }
  return applied;
}
