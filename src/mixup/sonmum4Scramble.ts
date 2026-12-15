import { mulberry32 } from '../puzzle/moves';
import { type SliceId } from './geometry';
import { type MixupMove } from './notation';
import { SON_MUM_4_ALGORITHMS } from './sonmumAlgorithms';
import { type MixupState } from './state';

/**
 * Scrambler for the MF8 Son-Mum 4x4 V1.
 *
 * A plain random walk leaves most of the puzzle fused: the 16 son cells of a face centre only come apart
 * under 45° layer turns that are then undone again, and a random walk gets stuck in bandaged states long
 * before it has done that for every block (the generic Mixup scramble left about 45% of neighbouring cells
 * still moving together).  So, like the Curvy Copter Plus, this one is built from algorithms: the library
 * in `sonmumAlgorithms.ts` was found by an offline search for sequences that start with a 45° turn and
 * restore the cube shape, so they can be chained and each separates a different group.
 *
 * Each step samples candidate algorithms (as found or inverted, mostly after one loose 90° turn that
 * re-aims them), plays them on a copy, and commits the one that lowers the fusion score the most per move.
 * It stops when `isThoroughlyScrambled` holds (no face centre in one piece, no 2x2 quarter or wing pair still
 * together, at most 10% of neighbouring cells still together) and then adds one 45° turn so the shape
 * shifts.  The result is a seeded list of real legal turns.
 */

export interface ScrambleReport {
  /** Neighbouring son cells (same face, same row or column) that still share an orientation. */
  readonly fusedNeighbours: number;
  readonly totalNeighbours: number;
  /** 2x2 quarters of a face centre that are still one rigid piece group. */
  readonly fusedQuarters: number;
  /** Face centres whose 16 cells are all still one rigid block. */
  readonly wholeBlocks: number;
  /** Wing pairs of one cube edge that still move together. */
  readonly fusedWingPairs: number;
  /** All pairs of cells from one face centre that share an orientation (out of 6 x 120). */
  readonly fusedCellPairs: number;
  /** Pieces still in their home orientation. */
  readonly atHome: number;
}

interface Groups {
  readonly cells: readonly (readonly number[])[]; // per face: 16 indices, [a * 4 + b]
  readonly wingPairs: readonly (readonly [number, number])[];
}

function buildGroups(state: MixupState): Groups {
  const index = new Map<string, number>();
  state.pieces.forEach((p, i) => index.set(p.label, i));
  const cells: number[][] = [];
  for (const f of ['U', 'D', 'L', 'R', 'F', 'B']) {
    const face: number[] = [];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) face.push(index.get(`Son-${f}-${a}${b}`)!);
    cells.push(face);
  }
  const wingPairs: [number, number][] = [];
  for (const p of state.pieces) {
    if (p.label.startsWith('Wing-') && p.label.endsWith('-p')) {
      wingPairs.push([index.get(p.label)!, index.get(`${p.label.slice(0, -1)}m`)!]);
    }
  }
  return { cells, wingPairs };
}

/** Number of pieces that are not axis-aligned (sticking out of the cube shape). */
export function offCubeCount(state: MixupState): number {
  let off = 0;
  for (let i = 0; i < state.pieces.length; i++) {
    if (!state.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) off++;
  }
  return off;
}

/** True when every piece sits axis-aligned again, i.e. the puzzle is a cube (a macro must leave it so). */
export function isCubeShaped(state: MixupState): boolean {
  for (let i = 0; i < state.pieces.length; i++) {
    if (!state.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) return false;
  }
  return true;
}

function report(state: MixupState, g: Groups): ScrambleReport {
  const o = (i: number) => state.getOrientationIndex(i);
  let fusedNeighbours = 0;
  let totalNeighbours = 0;
  let fusedQuarters = 0;
  let wholeBlocks = 0;
  let fusedCellPairs = 0;
  for (const face of g.cells) {
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) {
        const here = o(face[a * 4 + b]);
        if (a < 3) {
          totalNeighbours++;
          if (here === o(face[(a + 1) * 4 + b])) fusedNeighbours++;
        }
        if (b < 3) {
          totalNeighbours++;
          if (here === o(face[a * 4 + b + 1])) fusedNeighbours++;
        }
      }
    }
    for (const qa of [0, 2]) {
      for (const qb of [0, 2]) {
        const q = [face[qa * 4 + qb], face[(qa + 1) * 4 + qb], face[qa * 4 + qb + 1], face[(qa + 1) * 4 + qb + 1]];
        if (q.every((i) => o(i) === o(q[0]))) fusedQuarters++;
      }
    }
    if (face.every((i) => o(i) === o(face[0]))) wholeBlocks++;
    for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) if (o(face[i]) === o(face[j])) fusedCellPairs++;
  }
  let fusedWingPairs = 0;
  for (const [p, m] of g.wingPairs) if (o(p) === o(m)) fusedWingPairs++;
  let atHome = 0;
  for (let i = 0; i < state.pieces.length; i++) if (o(i) === 0) atHome++;
  return { fusedNeighbours, totalNeighbours, fusedQuarters, wholeBlocks, fusedWingPairs, fusedCellPairs, atHome };
}

/** How fused the puzzle still is; 0 would mean every pair of cells and wings has come apart. */
function score(r: ScrambleReport): number {
  return 2 * r.fusedNeighbours + r.fusedCellPairs + 8 * r.fusedQuarters + 30 * r.wholeBlocks + 8 * r.fusedWingPairs + 3 * r.atHome;
}

/** The stopping rule: what "thoroughly separated" means. */
export function isThoroughlyScrambled(r: ScrambleReport): boolean {
  return (
    r.wholeBlocks === 0 &&
    r.fusedQuarters === 0 &&
    r.fusedWingPairs === 0 &&
    r.atHome <= 3 &&
    r.fusedNeighbours <= 0.1 * r.totalNeighbours &&
    r.fusedCellPairs <= 60
  );
}

export function scrambleReport(state: MixupState): ScrambleReport {
  return report(state, buildGroups(state));
}

const MIDDLE: readonly SliceId[] = ['M', 'E', 'S', 'Mr', 'Ml', 'Eu', 'Ed', 'Sf', 'Sb'];
const OUTER: readonly SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B'];
const WIDE: readonly SliceId[] = ['Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw'];

const MIN_MOVES = 36;
const MAX_MOVES = 150;
/** Length of the closing shape-shifting finale (the first turn is a 45° turn, the rest keep the shape shifted). */
const FINALE_MOVES = 6;

export function scrambleSonMum4(state: MixupState, moveCount?: number, seed = 0x517ed3a1): MixupMove[] {
  const rng = mulberry32(seed);
  // an explicit move count includes the closing shape-shifting finale, so the algorithms get fewer moves
  const finaleMoves = moveCount === undefined ? FINALE_MOVES : Math.max(1, Math.min(FINALE_MOVES, Math.floor(moveCount / 4)));
  const limit = moveCount === undefined ? MAX_MOVES : Math.max(0, moveCount - finaleMoves);
  const groups = buildGroups(state);
  const applied: MixupMove[] = [];
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const norm = (id: SliceId, steps: number): number => {
    const order = state.sliceMap.get(id)!.stepOrder;
    const n = ((steps % order) + order) % order;
    return n > order / 2 ? n - order : n;
  };
  const mv = (slice: SliceId, steps: number): MixupMove => ({ slice, steps: norm(slice, steps) });

  const randomTurn = (ids: readonly SliceId[], odd45: boolean): MixupMove => {
    const id = pick(ids);
    const order = state.sliceMap.get(id)!.stepOrder;
    if (order === 4) return mv(id, pick([1, -1, 2]));
    return mv(id, odd45 ? pick([1, -1, 3, -3]) : pick([1, -1, 2, -2, 4]));
  };

  const parsed: readonly (readonly MixupMove[])[] = SON_MUM_4_ALGORITHMS.map((alg) =>
    alg.split(' ').map((tok) => {
      const m = /^([A-Za-z]+)(-?\d+)$/.exec(tok)!;
      return { slice: m[1] as SliceId, steps: Number(m[2]) };
    }),
  );
  const invert = (seq: readonly MixupMove[]): MixupMove[] => [...seq].reverse().map((m) => mv(m.slice, -m.steps));

  const candidate = (): MixupMove[] => {
    const alg = pick(parsed);
    // the algorithm as found, or its inverse; mostly after a loose 90° turn that re-aims it
    const base = rng() < 0.5 ? [...alg] : invert(alg);
    return rng() < 0.6 ? [randomTurn([...OUTER, ...WIDE], false), ...base] : base;
  };

  const play = (s: MixupState, seq: readonly MixupMove[]): boolean => {
    for (const m of seq) if (!s.tryTurn(m.slice, m.steps)) return false;
    return true;
  };

  let current = score(report(state, groups));
  let stale = 0;
  while (applied.length < limit) {
    const r = report(state, groups);
    if (applied.length >= MIN_MOVES && isThoroughlyScrambled(r)) break;
    // steepest descent per move over a handful of candidate algorithms
    let best: { seq: MixupMove[]; sc: number; gain: number } | null = null;
    for (let tries = 0; tries < 12; tries++) {
      const seq = candidate();
      if (applied.length + seq.length > limit) continue;
      const trial = state.clone();
      if (!play(trial, seq) || !isCubeShaped(trial)) continue;
      const sc = score(report(trial, groups));
      const gain = (current - sc) / seq.length;
      if (!best || gain > best.gain) best = { seq, sc, gain };
    }
    if (!best) {
      if (++stale > 8) break;
      continue;
    }
    if (best.sc >= current && rng() < 0.7) continue; // mostly refuse a macro that does not help
    for (const m of best.seq) {
      state.tryTurn(m.slice, m.steps);
      applied.push(m);
    }
    current = best.sc;
    stale = 0;
  }

  // an explicit short count may stop between algorithms: fill with loose 90° turns (the cube keeps its shape)
  while (moveCount !== undefined && applied.length < limit) {
    const m = randomTurn([...OUTER, ...WIDE], false);
    if (m.slice === applied[applied.length - 1]?.slice) continue;
    if (state.tryTurn(m.slice, m.steps)) applied.push(m);
  }

  // Finale: leave the puzzle visibly shape-shifted.  The first turn is an odd 45° middle-layer turn; every
  // following turn is the legal one (of a few sampled) that leaves the most pieces off the cube, never
  // undoing the turn before it, so layers pile up at different angles instead of one slab sitting at 45°.
  const target = moveCount === undefined ? applied.length + finaleMoves : moveCount;
  for (let t = 0; t < 40 && applied.length < target; t++) {
    const m = randomTurn(MIDDLE, true);
    if (state.tryTurn(m.slice, m.steps)) {
      applied.push(m);
      break;
    }
  }
  while (applied.length < target) {
    const last = applied[applied.length - 1];
    let best: { m: MixupMove; off: number } | null = null;
    for (let tries = 0; tries < 14; tries++) {
      const m = randomTurn(rng() < 0.6 ? [...MIDDLE, ...OUTER, ...WIDE] : [...OUTER, ...WIDE], rng() < 0.7);
      if (last && m.slice === last.slice) continue;
      const trial = state.clone();
      if (!trial.tryTurn(m.slice, m.steps)) continue;
      const off = offCubeCount(trial);
      if (!best || off > best.off) best = { m, off };
    }
    if (!best) {
      // every sampled candidate was blocked (a bandaged shape): an explicit count falls back to any legal turn that is not the last one
      if (moveCount === undefined) break;
      const legal = state.slices.filter((s) => s.id !== last?.slice && state.checkTurn(s.id, 1).ok);
      if (legal.length === 0) break;
      const s = pick(legal);
      best = { m: mv(s.id, 1), off: 0 };
    }
    state.tryTurn(best.m.slice, best.m.steps);
    applied.push(best.m);
  }
  return applied;
}
