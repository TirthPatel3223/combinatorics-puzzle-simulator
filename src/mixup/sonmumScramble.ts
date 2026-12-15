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
 */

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

/** Full scramble, mutating `state` and returning the legal moves applied, in order. */
export function scrambleSonMum(state: MixupState, minMacros = 24, seed = 0x5a17, maxMacros = 400): MixupMove[] {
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

  let mixing = sonMumMixing(state);
  for (let macro = 0; macro < maxMacros; macro++) {
    if (macro >= minMacros && mixing.wingsApart >= 22 && mixing.sonsSplit === 6 && mixing.sonCellsApart >= 46) break;
    // best of a few random conjugates: keeps the walk moving toward separated groups
    let best: { moves: MixupMove[]; after: MixupState } | null = null;
    let bestScore = -Infinity;
    for (let tries = 0; tries < 14; tries++) {
      const cand = propose(state);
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
  return applied;
}
