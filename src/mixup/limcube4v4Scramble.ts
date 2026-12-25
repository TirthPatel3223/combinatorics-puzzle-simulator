import { mulberry32 } from '../puzzle/moves';
import { type SliceId, type SliceSpec } from './geometry';
import { type MixupMove } from './notation';
import { type MixupState } from './state';

/**
 * Multi-phase scramble for LimCube 4x4 Mixup IV (30° 4-layer Mixup).
 *
 * 1. Cube-preserving y=0 & cuboid mix: keeps y=0 unbandaged via Uw/Dw/Eu/Ed/U/D and 180° side turns
 *    (plus R/L 90° while U/D L/R arms hold 1x1s), splitting all four F/B/R/L 2x1+2x1 centers.
 * 2. Orbit-crossing 30°/60° middle-layer jumbles (Eu/Ed/E/M/S by ±30°/±60°) interleaved with
 *    perpendicular 90°/180° outer turns to swap centers with inner edges and outer edges with wings,
 *    and break up 2x1 and 1x1 strips across all faces.
 * 3. Optional x=0 / z=0 unlock moves when a phase-1 alignment leaves U/D or R/L clear.
 *
 * A closing `jumbleWalk` is appended by `scrambleMixup` when `moveCount` is omitted.
 */
export function scrambleLimCube4V4(
  state: MixupState,
  moveCount?: number,
  seed = 0x4c494d34,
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

  // Phase 1: Cube-preserving multi-layer mix before 30° orbit crossing.
  if (state.spec.id === 'limcube-4x4-mixup-i') {
    // Mixup I has all 21 slices free initially: mix 90°/180° across X, Y, Z (outer, wide, and inner 4-layer).
    const all90Pool: readonly SliceId[] = [
      'U', 'D', 'L', 'R', 'F', 'B',
      'Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw',
      'Eu', 'Ed', 'Ml', 'Mr', 'Sf', 'Sb', 'E', 'M', 'S',
    ];
    for (let r = 0; r < 18 && applied.length < limit; r++) {
      const cands = all90Pool.filter((id) => id !== prevSlice && state.sliceMap.get(id)!.axis !== prevAxis);
      const id = pick(cands.length > 0 ? cands : all90Pool);
      tryCommit(id, step90or180(state.sliceMap.get(id)!));
    }
  } else {
    // Phase 1: Cube-preserving y=0 splits + U/D/R/L/F/B mix (splits F/B/R/L 2x1+2x1 centers and moves U/D 2x2 centers)
    const yPool: readonly SliceId[] = ['U', 'D', 'Uw', 'Dw', 'Eu', 'Ed', 'E'];
    const side180Pool: readonly SliceId[] = ['R', 'L', 'F', 'B', 'M', 'S'];
    for (let r = 0; r < 6 && applied.length < limit; r++) {
      const yId = pick(yPool.filter((id) => id !== prevSlice));
      tryCommit(yId, step90or180(state.sliceMap.get(yId)!));
      if (r === 5) {
        // Ensure all F/B/R/L 2x1+2x1 center pairs have separated across y=0 before a 90° M/S locks y=0
        const hasUnbrokenSide = (['F', 'B', 'R', 'L'] as const).some((f) => {
          const orients = state.pieces
            .map((p, i) => (p.kind === 'center' && p.label.startsWith(`Center-${f}`) ? state.getOrientationIndex(i) : -1))
            .filter((o) => o >= 0);
          return orients.length > 1 && new Set(orients).size === 1;
        });
        if (hasUnbrokenSide) tryCommit('Uw', 1) || tryCommit('Eu', 3);
      }
      const sId = pick(side180Pool);
      const sSl = state.sliceMap.get(sId)!;
      // Prefer 180° to keep y=0 unbandaged, with occasional 90° M/S to move U/D 2x2 centers
      const steps = (sId === 'M' || sId === 'S') && r === 5 ? pick([3, -3]) : sSl.stepOrder === 4 ? 2 : 6;
      tryCommit(sId, steps);
    }

    // Unlock x=0 (Rw/Lw/Mr/Ml) briefly if all pieces happen to clear, or apply a short cuboid commutator on y=0
    for (let r = 0; r < 2 && applied.length < limit; r++) {
      const h = pick(['Uw', 'Dw', 'Eu', 'Ed'] as SliceId[]);
      const v = pick(['R', 'L', 'F', 'B'] as SliceId[]);
      const hSl = state.sliceMap.get(h)!;
      const hStep = hSl.stepOrder === 4 ? pick([1, -1]) : pick([3, -3]);
      commitSeq([
        { slice: v, steps: 2 },
        { slice: h, steps: hStep },
        { slice: v, steps: 2 },
        { slice: h, steps: -hStep },
        { slice: v, steps: 2 },
      ]);
    }
  }

  // Ensure every multi-piece center face is split before 30° jumbling locks any 0-plane
  const splitGuards: readonly { slice: SliceId; steps: number }[] = [
    { slice: 'Uw', steps: 1 },
    { slice: 'Eu', steps: 3 },
    { slice: 'Rw', steps: 1 },
    { slice: 'Fw', steps: 1 },
  ];
  for (const g of splitGuards) {
    if (applied.length >= limit) break;
    const byFace = new Map<string, number[]>();
    for (let i = 0; i < state.pieces.length; i++) {
      if (state.pieces[i].kind === 'center') {
        const f = state.pieces[i].label.split('-')[1];
        const arr = byFace.get(f) ?? [];
        arr.push(state.getOrientationIndex(i));
        byFace.set(f, arr);
      }
    }
    const hasUnbroken = [...byFace.values()].some((arr) => arr.length > 1 && new Set(arr).size === 1);
    if (!hasUnbroken) break;
    tryCommit(g.slice, g.steps);
  }

  // Phase 2: 30° / 60° orbit-crossing jumbles across all middle slices (Eu, Ed, E, M, S)
  const outerFaces: readonly SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const midCands: readonly SliceId[] = ['Eu', 'Ed', 'M', 'S', 'E', 'Mr', 'Ml', 'Sf', 'Sb'];
  const activeMidAxes: SliceId[] = ['Eu', 'M', 'S', 'Ed', 'E', 'M', 'S', 'Eu', 'M', 'S', 'Ed', 'E'];

  for (let r = 0; r < activeMidAxes.length && applied.length < limit; r++) {
    const preferred = activeMidAxes[r];
    let turnedMid = false;
    if (tryCommit(preferred, stepNon90())) {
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
    // Occasionally apply an un-jumbling 30°/60° turn on the same or another middle slice
    if (r % 3 === 1 && applied.length < limit) {
      for (const m2 of shuffle(['E', 'M', 'S', 'Eu', 'Ed'] as SliceId[])) {
        if (m2 !== prevSlice && tryCommit(m2, stepNon90())) break;
      }
    }
  }

  // Phase 3: If an explicit moveCount requires more moves, continue with legal non-redundant turns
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
