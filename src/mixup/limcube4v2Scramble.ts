import { mulberry32 } from '../puzzle/moves';
import { type SliceId, type SliceSpec } from './geometry';
import { type MixupMove } from './notation';
import { type MixupState } from './state';

/**
 * Multi-phase scramble for LimCube 4x4 Mixup II (30° 4-layer Mixup with all 6 centers
 * fused as 2x2 blocks).
 *
 * At solved, every 0-plane (`x=0`, `y=0`, `z=0`) is bandaged by 4 fused 2x2 centers, so
 * only outer faces (`U/D/L/R/F/B`) and whole middle slabs (`M/E/S`) can turn.
 *
 * 1. Cube-preserving 90°/180° outer + middle slab turns permute corners and swap centers.
 * 2. Sequential 3-axis unlock conjugates (`y=0`, `x=0`, `z=0`): park the 4 equator centers
 *    off a 0-plane via `M/E/S ±30° + two 90° outer turns`, flip one inner half (`Eu/Ed`,
 *    `Mr/Ml`, `Sf/Sb`) by 180°, then unpark back to a cube shape — preserving cube-shape
 *    boundaries so all three zero planes unlock cleanly and separate adjacent 1x1 pairs.
 * 3. Orbit-crossing 30°/60° middle jumbles interleaved with perpendicular 90°/180° outer
 *    turns mix `inner edge <-> center` and `outer edge <-> wing`.
 *
 * A closing `jumbleWalk` is appended by `scrambleMixup` when `moveCount` is omitted.
 */
export function scrambleLimCube4V2(
  state: MixupState,
  moveCount?: number,
  seed = 0x4c494d32,
): MixupMove[] {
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

  const step90or180 = (sl: SliceSpec): number => {
    if (sl.stepOrder === 4) return pick([1, -1, 2]);
    return pick([3, -3, 6]);
  };
  const stepNon90 = (): number => pick([1, -1, 2, -2, 4, -4, 5, -5]);

  // Phase 1: Cube-preserving 90°/180° mix on whole outer faces & M/E/S
  const cubePool: readonly SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'];
  for (let r = 0; r < 6 && applied.length < limit; r++) {
    const cands = cubePool.filter((id) => state.sliceMap.get(id)!.axis !== prevAxis);
    const id = pick(cands.length > 0 ? cands : cubePool);
    tryCommit(id, step90or180(state.sliceMap.get(id)!));
  }

  // Phase 2: Sequential unlock-and-flip conjugates on all three 0-planes (y=0, x=0, z=0).
  // A 180° turn on a single thin middle slice (Eu/Ed, Mr/Ml, Sf/Sb) keeps outer boundaries intact
  // so unparking always restores a clean cube and the next axis unlocks on the first attempt.
  interface UnlockPlan {
    readonly mid: SliceId;
    readonly outerA: SliceId;
    readonly outerB: SliceId;
    readonly thinA: SliceId;
    readonly thinB: SliceId;
  }
  const plans: readonly UnlockPlan[] = [
    { mid: 'E', outerA: 'R', outerB: 'L', thinA: 'Eu', thinB: 'Ed' },
    { mid: 'M', outerA: 'U', outerB: 'D', thinA: 'Mr', thinB: 'Ml' },
    { mid: 'S', outerA: 'R', outerB: 'L', thinA: 'Sf', thinB: 'Sb' },
  ];

  for (const plan of shuffle(plans)) {
    if (applied.length >= limit) break;
    const thin = rng() < 0.5 ? plan.thinA : plan.thinB;
    for (const sMid of shuffle([2, -2, 1, -1])) {
      const sA = pick([1, -1]);
      const sB = pick([1, -1]);
      if (
        commitSeq([
          { slice: plan.mid, steps: sMid },
          { slice: plan.outerA, steps: sA },
          { slice: plan.outerB, steps: sB },
          { slice: thin, steps: 6 },
          { slice: plan.outerB, steps: -sB },
          { slice: plan.outerA, steps: -sA },
          { slice: plan.mid, steps: -sMid },
        ])
      ) {
        break;
      }
    }
    if (applied.length < limit) {
      const alt = pick(cubePool.filter((id) => state.sliceMap.get(id)!.axis !== state.sliceMap.get(plan.mid)!.axis));
      tryCommit(alt, step90or180(state.sliceMap.get(alt)!));
    }
  }

  // Phase 3: Cross-axis 30°/60° orbit jumbles across whole and single middle slices
  const outerFaces: readonly SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const midCands: readonly SliceId[] = ['E', 'M', 'S', 'Eu', 'Ed', 'Mr', 'Ml', 'Sf', 'Sb'];
  const activeMid: readonly SliceId[] = ['E', 'M', 'S', 'Eu', 'Mr', 'Sf', 'Ed', 'Ml', 'Sb', 'E', 'M', 'S'];

  for (let r = 0; r < activeMid.length && applied.length < limit; r++) {
    let turnedMid = false;
    if (activeMid[r] !== prevSlice && tryCommit(activeMid[r], stepNon90())) {
      turnedMid = true;
    } else {
      for (const alt of shuffle(midCands)) {
        if (alt !== prevSlice && tryCommit(alt, stepNon90())) {
          turnedMid = true;
          break;
        }
      }
    }
    const perpOuter = shuffle(outerFaces.filter((id) => state.sliceMap.get(id)!.axis !== prevAxis));
    let outerDone = 0;
    for (const oid of perpOuter) {
      if (applied.length >= limit) break;
      if (tryCommit(oid, pick([1, -1, 2]))) {
        outerDone++;
        if (outerDone >= (turnedMid ? 2 : 1)) break;
      }
    }
  }

  // Phase 4: Top up to explicit moveCount if requested
  while (applied.length < (moveCount ?? 0)) {
    const legal = state.slices.filter((s) => s.id !== prevSlice && s.axis !== prevAxis && state.checkTurn(s.id, 1).ok);
    const pool = legal.length > 0 ? legal : state.slices.filter((s) => s.id !== prevSlice && state.checkTurn(s.id, 1).ok);
    if (pool.length === 0) break;
    const sl = pick(pool);
    const steps = sl.stepOrder === 4 ? pick([1, -1, 2]) : pick([1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]);
    tryCommit(sl.id, steps);
  }

  return applied;
}
