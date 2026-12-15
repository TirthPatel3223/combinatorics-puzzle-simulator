import { mulberry32 } from '../puzzle/moves';
import { type SliceId } from './geometry';
import { type MixupMove } from './notation';
import { faceMixing, fusedPairFraction, isCubic } from './sonmumMetrics';
import { type MixupState } from './state';

const SLABS: readonly SliceId[] = ['E', 'M', 'S'];
const OUTERS: readonly SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B'];

/** Plain face turns at the start (they only move corners, edges and whole centre blocks). */
const OPENING_TURNS = 8;
/** Rounds of "a face turn, then the best separating algorithm". */
const SEPARATION_ROUNDS = 10;
/** Candidate algorithms tried per round. */
const CANDIDATES = 14;
/** Shape-shifting rounds at the end (a 45° slab turn left unfinished, then outer turns). */
const SHAPE_SHIFT_ROUNDS = 3;

/**
 * The separating algorithms found by search (tools/sonmum1/find_algs.gen.ts, docs/mf8-son-mum-cube-v1.md).
 * Each is a conjugate  X Y.. X'  of a 45° middle-slab turn X (odd steps: ±1 or ±3) around one or two
 * outer-layer turns Y that become legal once X has carried the son pieces across the layer planes. They
 * return the puzzle to cube form, so they are state-independent and can be chained. The strongest family
 * is a slab around a double half-turn of opposite faces (`E L2 R2 E'`: 24 son pieces trade places, 72 of
 * the 216 same-block pairs split), then adjacent half-turns (`E L2 F2 E'`: 63), then single turns
 * (`E' F2 E`: 36, six son pieces of F swap with six of R).
 */
export function randomSeparatingCandidate(rng: () => number): MixupMove[] {
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const slice = pick(SLABS);
  const steps = pick([1, -1, 3, -3]);
  const ys: MixupMove[] = [{ slice: pick(OUTERS), steps: pick([2, 2, 1, -1]) }];
  if (rng() < 0.6) ys.push({ slice: pick(OUTERS), steps: 2 });
  return [{ slice, steps }, ...ys, { slice, steps: -steps }];
}

/**
 * Son-Mum V1 scramble, in the way the Curvy Copter Plus one is built:
 *   1. plain face turns;
 *   2. rounds of a face turn plus the separating algorithm that splits the most still-fused son
 *      pieces (every candidate must bring the puzzle back to cube form);
 *   3. a shape-shifting finale: unfinished 45° slab turns and outer turns, leaving the cube out of shape
 *      and bandaged as the real scramble does (fan2cube's first solving step is "return to cube form").
 * Every move is a legal turn applied to `state`; the list is the exact sequence.
 */
export function scrambleSonMumV1(state: MixupState, moveCount?: number, seed = 0x517ed3a1): MixupMove[] {
  const rng = mulberry32(seed);
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const limit = moveCount ?? Infinity;
  const applied: MixupMove[] = [];
  let lastFace: SliceId | null = null;

  const commit = (slice: SliceId, steps: number): boolean => {
    if (applied.length >= limit) return false;
    if (!state.tryTurn(slice, steps)) return false;
    applied.push({ slice, steps });
    return true;
  };
  const commitSeq = (seq: readonly MixupMove[]): void => {
    for (const m of seq) if (!commit(m.slice, m.steps)) return;
  };
  const faceTurn = (): void => {
    for (let k = 0; k < 12; k++) {
      const f = pick(OUTERS.filter((id) => id !== lastFace));
      if (commit(f, pick([1, -1, 2]))) {
        lastFace = f;
        return;
      }
    }
  };

  // 1. plain turns
  for (let i = 0; i < OPENING_TURNS; i++) faceTurn();

  // 2. separating algorithms
  for (let r = 0; r < SEPARATION_ROUNDS && applied.length < limit; r++) {
    faceTurn();
    let best: { seq: MixupMove[]; score: number } | null = null;
    for (let c = 0; c < CANDIDATES; c++) {
      const seq = randomSeparatingCandidate(rng);
      const trial = state.clone();
      if (!seq.every((m) => trial.tryTurn(m.slice, m.steps)) || !isCubic(trial)) continue;
      const score = fusedPairFraction(trial) - 0.03 * faceMixing(trial);
      if (!best || score < best.score) best = { seq, score };
    }
    if (best) commitSeq(best.seq);
  }

  // 3. shape-shifting finale
  const offCube = (): number => {
    let n = 0;
    for (let i = 0; i < state.pieces.length; i++) {
      if (state.getPieceMatrix(i).some((x) => Math.abs(x) > 1e-6 && Math.abs(Math.abs(x) - 1) > 1e-6)) n++;
    }
    return n;
  };
  for (let r = 0; r < SHAPE_SHIFT_ROUNDS && applied.length < limit; r++) {
    const slabs = SLABS.filter((id) => state.checkTurn(id, 1).ok);
    if (slabs.length === 0) break;
    const slab = pick(slabs);
    commit(slab, pick([1, -1, 3, -3]));
    const axis = state.sliceMap.get(slab)!.axis;
    const perp = OUTERS.filter((id) => state.sliceMap.get(id)!.axis !== axis && state.checkTurn(id, 1).ok);
    for (let t = 0; t < 2 && perp.length > 0; t++) commit(pick(perp), pick([1, -1, 2]));
  }
  while (offCube() < 8 && applied.length < limit) {
    const legal = state.slices.filter((s) => s.stepOrder === 8 && state.checkTurn(s.id, 1).ok);
    if (legal.length === 0) break;
    if (!commit(pick(legal).id, pick([1, -1, 3, -3]))) break;
  }

  // honour an explicit move count with extra legal turns
  while (applied.length < (moveCount ?? 0)) {
    const legal = state.slices.filter((s) => state.checkTurn(s.id, 1).ok);
    if (legal.length === 0) break;
    const s = pick(legal);
    commit(s.id, s.stepOrder === 8 ? pick([1, -1, 2, -2, 3, -3]) : pick([1, -1, 2]));
  }
  return applied;
}
