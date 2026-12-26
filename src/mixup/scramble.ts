import { SONMUM_FINALE_MOVES, scrambleSonMum } from './sonmumScramble';
import { CUBE_ROTATIONS } from '../curvy/pieces';
import { ChunkMeter, type JumbleRules, jumbleWalk, largestChunk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { type SliceId, type SliceSpec } from './geometry';
import { octaLabels, separate } from './octaScramble';
import { type MixupMove } from './notation';
import { scrambleSonMumV1 } from './sonmumV1Scramble';
import { type MixupState } from './state';
import { scrambleSonMum4 } from './sonmum4Scramble';
import { scrambleSonMum4V2 } from './sonmum4v2Scramble';
import { scrambleLimCube4V2 } from './limcube4v2Scramble';
import { scrambleLimCube4V4 } from './limcube4v4Scramble';
import { scrambleByParting } from './partingScramble';

/** The jumbling walk at the end of a full scramble. */
const JUMBLE_WALK = { moves: 30, minFree: 3 };

const partsByAlgorithm = ({ spec }: MixupState): boolean => spec.family === 'limcube-master' || spec.family === 'sonmum-hybrid';

/** An octahedral Mixup's scramble leaves no more than about this share of its pieces in one block. */
const OCTA_CHUNK = 0.42;

const meter = new ChunkMeter(CUBE_ROTATIONS);

const JUMBLE_RULES: JumbleRules<MixupState, MixupMove, SliceId> = {
  clone: (s) => s.clone(),
  apply: (s, m) => void s.turn(m.slice, m.steps),
  free: (s) => s.legalSlices().map((sl) => sl.id),
  // `stepOrder` steps make a full turn; any part of it up to half a turn, either way.
  moves: (s, slice, rng) => {
    const half = s.sliceMap.get(slice)!.stepOrder / 2;
    const steps = (1 + Math.floor(rng() * half)) * (rng() < 0.5 ? 1 : -1);
    return s.checkTurn(slice, steps).ok ? [{ slice, steps: steps === -half ? half : steps }] : [];
  },
  labels: (s) => s.pieces.map((_, i) => meter.label(s.getPieceMatrix(i))),
};

function countOffCubePieces(state: MixupState): number {
  let off = 0;
  for (let i = 0; i < state.pieces.length; i++) {
    const m = state.getPieceMatrix(i);
    if (!m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) {
      off++;
    }
  }
  return off;
}

/**
 * Authentic multi-phase algorithmic Mixup Cube scrambler across all 13 WitEden Mixup models.
 *
 * Why naive random walks fail on Mixup Cubes:
 *   1. On 4-layer Mixups (4×4, 3×3×4, 4×4×3, plus their Edge-Split & Plus editions), a single
 *      45° thin-slice turn or 90° unequal-axis outer turn immediately straddle-bandages the 0-plane
 *      slices (`Uw/Dw/Eu/Ed`, `Rw/Lw/Mr/Ml`, `Fw/Bw/Sf/Sb`), trapping the rest of the walk on
 *      3×3 slices and leaving 2×2 centers and edge pairs unseparated.
 *   2. On Mixup Plus, inner-edge caps stay fused to their outer-edge wedges unless an odd 45°
 *      middle-slice turn (`±1, ±3`) places composite edges across the perpendicular outer cut
 *      planes before perpendicular turns peel the caps off.
 *   3. On 30° Mixup, middle turns of ±30° / ±60° (`±1, ±2, ±4, ±5`) must be interleaved with
 *      perpendicular outer turns so the `InnerThin`, `Med`, and `OuterThin` strips separate.
 *   4. On 3×3×4 & 4×4×3 Edge-Split, diagonal edge halves only split when `M/S` (or `E`) rotates
 *      edges onto the unlocked `0`-plane (`Uw/Dw` or `Rw/Lw/Fw/Bw`) before splitting.
 *
 * Mutates `state` in place and returns the exact sequence of legal moves applied.
 */
export function scrambleMixup(
  state: MixupState,
  moveCount?: number,
  seed = 0x517ed3a1,
): MixupMove[] {
  const applied = mixStages(state, moveCount, seed);
  if (moveCount !== undefined) return applied;
  if (state.spec.octa) {
    // Mixing can end where hardly a layer turns: back out of there first.
    while (applied.length > 12 && state.legalSlices().length < 4) {
      const m = applied.pop()!;
      state.turn(m.slice, -m.steps);
    }
    applied.push(...separate(state, mulberry32(seed ^ 0x5e9a7a7e), 24, applied[applied.length - 1]?.slice));
  }
  // A full scramble ends with the jumbling walk, which breaks the shape into small chunks.
  const octa = state.spec.octa;
  const rules = octa ? { ...JUMBLE_RULES, labels: octaLabels } : JUMBLE_RULES;
  const last = applied[applied.length - 1]?.slice;
  const options = octa ? { ...JUMBLE_WALK, walks: 2 } : partsByAlgorithm(state) ? { ...JUMBLE_WALK, walks: 5, choices: 8 } : JUMBLE_WALK;
  let walk = jumbleWalk(state, rules, mulberry32(seed ^ 0x6a756d62), options, last);
  // On the steep octahedra a walk now and then ends with half the puzzle still in one block: walk again.
  for (let again = 1; octa && again < 5 && largestChunk(octaLabels(walk.state)) > OCTA_CHUNK; again++) {
    const other = jumbleWalk(state, rules, mulberry32((seed + again) ^ 0x6a756d62), { ...JUMBLE_WALK, moves: 40 }, last);
    if (largestChunk(octaLabels(other.state)) < largestChunk(octaLabels(walk.state))) walk = other;
  }
  for (const move of walk.moves) state.turn(move.slice, move.steps);
  return [...applied, ...walk.moves];
}

/** Everything before the jumbling walk; with an explicit `moveCount`, the whole scramble. */
function mixStages(state: MixupState, moveCount: number | undefined, seed: number): MixupMove[] {
  // Son-Mum V2: plain face turns cannot pull its son blocks apart, so it has its own conjugate-based scramble.
  if (state.spec.family === 'sonmum') {
    return moveCount === undefined
      ? scrambleSonMum(state, 10, seed, 120, SONMUM_FINALE_MOVES)
      : scrambleSonMum(state, 0, seed, Math.max(1, Math.ceil(moveCount / 5)));
  }
  // Son-Mum 4x4 V2: wedge swaps of the 3x3 V2 first, then the 4x4 V1 scramble.
  if (state.spec.family === 'sonmum4-v2') return scrambleSonMum4V2(state, moveCount, seed);
  // Son-Mum 4x4 V3 has the 3x3 V1 son cells and slice set, so it uses the 3x3 V1 scramble.
  if (state.spec.family === 'sonmum4-v3') return scrambleSonMumV1(state, moveCount, seed);
  if (partsByAlgorithm(state)) return scrambleByParting(state, moveCount, seed);
  if (state.spec.family === 'limcube4v4') {
    return state.spec.id === 'limcube-4x4-mixup-ii'
      ? scrambleLimCube4V2(state, moveCount, seed)
      : scrambleLimCube4V4(state, moveCount, seed);
  }
  // Son-Mum V1: the 4x4 has its own algorithmic scramble; the 3x3 uses separating algorithms found by
  // search, then a shape-shifting finale.
  if (state.spec.family === 'sonmum-v1') {
    return state.spec.layers[0] === 4
      ? scrambleSonMum4(state, moveCount, seed)
      : scrambleSonMumV1(state, moveCount, seed);
  }
  const spec = state.spec;
  const rng = mulberry32(seed);
  const applied: MixupMove[] = [];
  const limit = moveCount ?? Infinity;

  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const shuffle = <T>(arr: readonly T[]): T[] => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let prevSlice: SliceId | null = null;
  let prevAxis = -1;

  const tryCommit = (sliceId: SliceId, steps: number): boolean => {
    if (applied.length >= limit) return false;
    const sl = state.sliceMap.get(sliceId);
    if (!sl) return false;
    const norm = ((steps % sl.stepOrder) + sl.stepOrder) % sl.stepOrder;
    if (norm === 0) return false;
    const signed = norm > sl.stepOrder / 2 ? norm - sl.stepOrder : norm;
    if (!state.tryTurn(sliceId, signed)) return false;
    applied.push({ slice: sliceId, steps: signed });
    prevSlice = sliceId;
    prevAxis = sl.axis;
    return true;
  };

  const commitSeq = (seq: readonly { slice: SliceId; steps: number }[]): boolean => {
    if (applied.length + seq.length > limit) return false;
    const trial = state.clone();
    for (const m of seq) {
      if (!trial.tryTurn(m.slice, m.steps)) return false;
    }
    for (const m of seq) {
      tryCommit(m.slice, m.steps);
    }
    return true;
  };

  const outerFaces: readonly SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const mid3: readonly SliceId[] = ['E', 'M', 'S'];
  const wideAll: readonly SliceId[] = (['Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw'] as SliceId[]).filter((id) =>
    state.sliceMap.has(id),
  );
  const inner4: readonly SliceId[] = (['Eu', 'Ed', 'Ml', 'Mr', 'Sf', 'Sb'] as SliceId[]).filter((id) =>
    state.sliceMap.has(id),
  );

  const has4Layers = spec.layers.includes(4);
  const is4x4x4 = spec.layers[0] === 4 && spec.layers[1] === 4 && spec.layers[2] === 4;
  const is3x3x4 = spec.layers[0] === 3 && spec.layers[1] === 4 && spec.layers[2] === 3;
  const is4x4x3 = spec.layers[0] === 4 && spec.layers[1] === 3 && spec.layers[2] === 4;

  const randomStep = (
    sl: SliceSpec,
    mode: 'any' | '90or180' | '180' | 'odd45' | 'non90_30',
  ): number => {
    if (sl.stepOrder === 4) {
      return mode === '180' ? 2 : pick([1, -1, 2]);
    }
    if (sl.stepOrder === 8) {
      if (mode === '180') return 4;
      if (mode === '90or180') return pick([2, -2, 4]);
      if (mode === 'odd45') return pick([1, -1, 3, -3]);
      return pick([1, -1, 2, -2, 3, -3, 4]);
    }
    if (mode === '180') return 6;
    if (mode === '90or180') return pick([3, -3, 6]);
    if (mode === 'non90_30') return pick([1, -1, 2, -2, 4, -4, 5, -5]);
    return pick([1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]);
  };

  // =========================================================================
  // PHASE 1: Cube/Cuboid-Preserving Multi-Layer Mix (before 45°/30° straddling)
  // =========================================================================
  if (is4x4x4) {
    const pool = [...outerFaces, ...wideAll, ...inner4];
    for (let i = 0; i < 18 && applied.length < limit; i++) {
      const cands = pool.filter((id) => id !== prevSlice && state.sliceMap.get(id)!.axis !== prevAxis);
      const list = shuffle(cands.length > 0 ? cands : pool.filter((id) => id !== prevSlice));
      for (const id of list) {
        if (tryCommit(id, randomStep(state.sliceMap.get(id)!, '90or180'))) break;
      }
    }
  } else if (is3x3x4) {
    // Y-slices turn 90°/180° freely while X/Z turn 180° (keeping y=0 unbandaged),
    // interleaved with classic cuboid swaps (V2 H V2 H' V2) across all 4 horizontal layers.
    const ySlices: SliceId[] = ['U', 'D', 'Uw', 'Dw', 'Eu', 'Ed'];
    const sideSlices: SliceId[] = ['R', 'L', 'F', 'B', 'M', 'S'];
    for (let r = 0; r < 4 && applied.length < limit; r++) {
      const h1 = pick(ySlices.filter((id) => id !== prevSlice));
      tryCommit(h1, randomStep(state.sliceMap.get(h1)!, '90or180'));
      const v1 = pick(sideSlices);
      tryCommit(v1, randomStep(state.sliceMap.get(v1)!, '180'));
      const hSwap = (['Uw', 'Dw', 'Eu', 'Ed'] as SliceId[])[r % 4];
      const vSwap = pick(['R', 'L', 'F', 'B'] as SliceId[]);
      const dir = r % 2 === 0 ? 1 : -1;
      const hStep = state.sliceMap.get(hSwap)!.stepOrder === 8 ? 2 * dir : dir;
      commitSeq([
        { slice: vSwap, steps: 2 },
        { slice: hSwap, steps: hStep },
        { slice: vSwap, steps: 2 },
        { slice: hSwap, steps: -hStep },
        { slice: vSwap, steps: 2 },
      ]);
    }
    if (spec.edgeSplit) {
      // Split diagonal edge halves across y=0 by tilting M/S ±45°, turning Eu2 or Ed2 (keeping U/D & y=0 clean!), then restoring.
      for (let k = 0; k < 6 && applied.length < limit; k++) {
        const midAx: SliceId = k % 2 === 0 ? 'M' : 'S';
        const dir = rng() < 0.5 ? 1 : -1;
        const eqSlice: SliceId = k % 2 === 0 ? 'Eu' : 'Ed';
        commitSeq([
          { slice: midAx, steps: dir },
          { slice: eqSlice, steps: pick([2, -2]) },
          { slice: midAx, steps: -dir },
        ]);
        tryCommit(pick(['U', 'D']), pick([1, -1, 2]));
        tryCommit(pick(['R', 'L', 'F', 'B']), 2);
      }
    }
  } else if (is4x4x3) {
    // U/D/E2 turn 90°/180° freely while X/Z slices turn 180° (keeping x=0 and z=0 unbandaged).
    // Guarantee F/B centers split (Mr4/Ml4), L/R centers split (Sf4/Sb4), and U/D centers split (Rw2/Fw2 + U/D).
    const splitM: SliceId = rng() < 0.5 ? 'Mr' : 'Ml';
    const splitS: SliceId = rng() < 0.5 ? 'Sf' : 'Sb';
    tryCommit(splitM, 4);
    tryCommit('U', pick([1, -1]));
    tryCommit(splitS, 4);
    tryCommit('D', pick([1, -1]));
    tryCommit('E', pick([2, -2]));
    const xzSlices: SliceId[] = ['R', 'L', 'Rw', 'Lw', 'Mr', 'Ml', 'F', 'B', 'Fw', 'Bw', 'Sf', 'Sb'];
    for (let r = 0; r < 4 && applied.length < limit; r++) {
      const yId: SliceId = r % 2 === 0 ? 'U' : 'D';
      tryCommit(yId, pick([1, -1, 2]));
      const xz1 = pick(xzSlices.filter((id) => state.sliceMap.get(id)!.axis !== prevAxis));
      tryCommit(xz1, randomStep(state.sliceMap.get(xz1)!, '180'));
      const vSwap = (['Rw', 'Fw', 'Mr', 'Sf'] as SliceId[])[r % 4];
      const hSwap = r % 2 === 0 ? 'U' : 'D';
      const dir = rng() < 0.5 ? 1 : -1;
      const vStep = randomStep(state.sliceMap.get(vSwap)!, '180');
      commitSeq([
        { slice: vSwap, steps: vStep },
        { slice: hSwap, steps: dir },
        { slice: vSwap, steps: vStep },
        { slice: hSwap, steps: -dir },
        { slice: vSwap, steps: vStep },
      ]);
    }
    // Ensure every multi-piece center group is split before Phase 2 releases 45°/90° turns.
    for (const axCheck of [0, 2] as const) {
      const targetSlice: SliceId = axCheck === 0 ? 'Mr' : 'Sf';
      const byFace = new Map<string, number[]>();
      for (let i = 0; i < state.pieces.length; i++) {
        if (state.pieces[i].kind === 'center') {
          const f = state.pieces[i].label.split('-')[1];
          const arr = byFace.get(f) ?? [];
          arr.push(state.getOrientationIndex(i));
          byFace.set(f, arr);
        }
      }
      const hasFusedSide = [...byFace.entries()].some(
        ([f, arr]) => f !== 'U' && f !== 'D' && arr.length > 1 && new Set(arr).size === 1,
      );
      if (hasFusedSide) tryCommit(targetSlice, 4);
    }
    if (spec.edgeSplit) {
      // Split diagonal edge halves across x=0 and z=0 using E±45° + inner 180° Mr4/Sf4, then restoring E.
      for (let k = 0; k < 6 && applied.length < limit; k++) {
        const dir = rng() < 0.5 ? 1 : -1;
        const innerSlice: SliceId = (['Mr', 'Ml', 'Sf', 'Sb'] as SliceId[])[k % 4];
        commitSeq([
          { slice: 'E', steps: dir },
          { slice: innerSlice, steps: 4 },
          { slice: 'E', steps: -dir },
        ]);
        const yNext = pick(['U', 'D', 'E'] as SliceId[]);
        tryCommit(yNext, randomStep(state.sliceMap.get(yNext)!, '90or180'));
        tryCommit(pick(['Rw', 'Lw', 'Fw', 'Bw']), 2);
      }
    }
  } else {
    // 3×3×3 series: outer 3×3 mix before jumbling.
    for (let i = 0; i < 10 && applied.length < limit; i++) {
      const cands = shuffle(outerFaces.filter((id) => state.sliceMap.get(id)!.axis !== prevAxis));
      for (const id of cands) {
        if (tryCommit(id, pick([1, -1, 2]))) break;
      }
    }
  }

  // =========================================================================
  // PHASE 2: Orbit-Crossing 45° / 30° Mixup Jumbles
  // =========================================================================
  if (spec.family === '30deg') {
    const axesOrder: SliceId[] = ['M', 'E', 'S', 'M', 'S', 'E', 'M', 'E', 'S', 'M'];
    for (let r = 0; r < axesOrder.length && applied.length < limit; r++) {
      const mId = axesOrder[r];
      const sl = state.sliceMap.get(mId)!;
      const step = r % 2 === 0 ? pick([1, -1, 5, -5]) : pick([2, -2, 4, -4]);
      tryCommit(mId, step);
      const perpOuter = shuffle(outerFaces.filter((id) => state.sliceMap.get(id)!.axis !== sl.axis));
      for (let t = 0; t < 2 && applied.length < limit; t++) {
        tryCommit(perpOuter[t % perpOuter.length], pick([1, -1, 2]));
      }
    }
  } else {
    if (has4Layers) {
      for (const inId of shuffle(inner4)) {
        if (applied.length >= limit) break;
        const sl = state.sliceMap.get(inId)!;
        if (!state.checkTurn(inId, 1).ok) continue;
        if (tryCommit(inId, randomStep(sl, 'odd45'))) {
          const followPool = shuffle([...outerFaces, ...wideAll]).filter((id) => id !== prevSlice);
          for (const oid of followPool) {
            const osl = state.sliceMap.get(oid)!;
            if (tryCommit(oid, randomStep(osl, spec.edgeSplit ? '90or180' : 'any'))) break;
          }
        }
      }
    }

    const roundsCount = spec.family === 'plus' ? 10 : 8;
    const baseCycle = shuffle(['E', 'M', 'S'] as SliceId[]);
    for (let r = 0; r < roundsCount && applied.length < limit; r++) {
      const mId = baseCycle[r % 3];
      const mSl = state.sliceMap.get(mId)!;
      if (!tryCommit(mId, randomStep(mSl, 'odd45'))) {
        for (const alt of shuffle(mid3)) {
          if (tryCommit(alt, randomStep(state.sliceMap.get(alt)!, 'odd45'))) break;
        }
      }
      const activeAxis = prevAxis;
      const perpPool = shuffle([
        ...outerFaces.filter((id) => state.sliceMap.get(id)!.axis !== activeAxis),
        ...wideAll.filter((id) => state.sliceMap.get(id)!.axis !== activeAxis),
      ]);
      let did = 0;
      for (const oid of perpPool) {
        if (applied.length >= limit) break;
        if (tryCommit(oid, pick([1, -1, 2]))) {
          did++;
          if (did >= 2) break;
        }
      }
    }
  }

  // =========================================================================
  // PHASE 3: Shape-Shifting Finale
  // =========================================================================
  for (let i = 0; i < 4 && applied.length < limit; i++) {
    const legal = state.slices.filter((s) => s.id !== prevSlice && s.axis !== prevAxis && state.checkTurn(s.id, 1).ok);
    const pool = legal.length > 0 ? legal : state.slices.filter((s) => s.id !== prevSlice && state.checkTurn(s.id, 1).ok);
    if (pool.length === 0) break;
    const mids = pool.filter((s) => s.stepOrder > 4);
    const sl = mids.length > 0 && i % 2 === 0 ? pick(mids) : pick(pool);
    const mode = sl.stepOrder === 8 ? 'odd45' : sl.stepOrder === 12 ? 'non90_30' : '90or180';
    tryCommit(sl.id, randomStep(sl, mode));
  }

  while (applied.length < (moveCount ?? 0)) {
    const legal = state.slices.filter((s) => s.id !== prevSlice && state.checkTurn(s.id, 1).ok);
    const pool = legal.length > 0 ? legal : state.slices.filter((s) => state.checkTurn(s.id, 1).ok);
    if (pool.length === 0) break;
    const sl = pick(pool);
    tryCommit(sl.id, randomStep(sl, 'any'));
  }

  if (moveCount === undefined && countOffCubePieces(state) < 8) {
    for (const sl of shuffle(state.slices.filter((s) => s.stepOrder > 4))) {
      const mode = sl.stepOrder === 8 ? 'odd45' : 'non90_30';
      if (tryCommit(sl.id, randomStep(sl, mode)) && countOffCubePieces(state) >= 8) break;
    }
  }

  return applied;
}
