import { mulberry32 } from '../puzzle/moves';
import { dot } from '../puzzle/vec';
import { FACE_ORDER, type FaceId, type SunVariantId } from './config';
import { formatAlgorithm, parseAlgorithm } from './notation';
import { type SunMove, SunState, invertMove } from './state';

/**
 * Verified mf8 Sun Cube (122-piece) algorithms from Dan Avi's / community guides:
 * - Cube-preserving orbit-mixing algorithms (`SUN_PATTERN`, `CENTER_TRI_CYCLE`, `KITE_CYCLE_R/L`)
 * - Shape-shifting jumble sequences (`COMMUTATOR_FR`, `OUTER_JUMBLE`, `JUMBLE_CROSS`, `JUMBLE_FLIP`)
 */
export const SUN_PATTERN: readonly SunMove[] = parseAlgorithm(
  'F+ B- R2 L2 U2 D2 F- B+ R2 L2 U2 D2 F2 B2',
);

export const CENTER_TRI_CYCLE: readonly SunMove[] = parseAlgorithm(
  "U+ L' U- F2 L' U L F2 U+ L U-",
);

export const KITE_CYCLE_R: readonly SunMove[] = parseAlgorithm(
  'U+ R2 U+ R2 U- R2 R- L+ D2 R+ L- R2 U+ R2 U- R2 U- R2 R- L+ D2 R+ L- R2',
);

export const KITE_CYCLE_L: readonly SunMove[] = parseAlgorithm(
  'U- L2 U- L2 U+ L2 R- L+ D2 R+ L- L2 U- L2 U+ L2 U+ L2 R- L+ D2 R+ L- L2',
);

export const COMMUTATOR_FR: readonly SunMove[] = parseAlgorithm('F+ R F- R');

export const OUTER_JUMBLE: readonly SunMove[] = parseAlgorithm(
  'R2 U+ R2 D- R2 U+ R2 U- R2 U- D+ R2',
);

export const JUMBLE_CROSS: readonly SunMove[] = parseAlgorithm('U+ R2 D+ L2 U-');

export const JUMBLE_FLIP: readonly SunMove[] = parseAlgorithm('U+ R2 U-');

/**
 * Verified mf8 Bandaged Sun Cube (98-piece) algorithms:
 * - Cube-preserving orbit-mixing sequences keeping all 6 faces unlocked (`BANDAGED_SUN_UD`,
 *   `BANDAGED_SUN_RL`, `BANDAGED_ORBIT_MIX`)
 * - Shape-shifting sequences (`F+ U2 F-`, `F- R2 F+`, `F+ U2 F- B- R2 B+`)
 */
export const BANDAGED_SUN_UD: readonly SunMove[] = parseAlgorithm(
  'F+ B+ U2 D2 F- B- U2 D2',
);

export const BANDAGED_SUN_RL: readonly SunMove[] = parseAlgorithm(
  'F- B- R2 L2 F+ B+ R2 L2',
);

export const BANDAGED_ORBIT_MIX: readonly SunMove[] = parseAlgorithm(
  "F+ B+ U D2 U' F- B- U D2 U'",
);

export const BANDAGED_SHIFT_U: readonly SunMove[] = parseAlgorithm('F+ U2 F-');
export const BANDAGED_SHIFT_R: readonly SunMove[] = parseAlgorithm('F- R2 F+');

type FaceMap = Readonly<Record<FaceId, FaceId>>;

const CUBE_FACE_ROTATIONS: readonly FaceMap[] = (() => {
  const dirs: Record<FaceId, readonly [number, number, number]> = {
    U: [0, 1, 0],
    D: [0, -1, 0],
    F: [0, 0, 1],
    B: [0, 0, -1],
    R: [1, 0, 0],
    L: [-1, 0, 0],
  };
  const faceOf = (v: readonly [number, number, number]): FaceId =>
    FACE_ORDER.find((f) => dot(v, dirs[f]) > 0.9)!;

  const maps: FaceMap[] = [];
  for (const uf of FACE_ORDER) {
    for (const ff of FACE_ORDER) {
      const u = dirs[uf];
      const f = dirs[ff];
      if (Math.abs(dot(u, f)) > 0.1) continue;
      const r: [number, number, number] = [
        u[1] * f[2] - u[2] * f[1],
        u[2] * f[0] - u[0] * f[2],
        u[0] * f[1] - u[1] * f[0],
      ];
      maps.push({
        U: uf,
        D: faceOf([-u[0], -u[1], -u[2]]),
        F: ff,
        B: faceOf([-f[0], -f[1], -f[2]]),
        R: faceOf(r),
        L: faceOf([-r[0], -r[1], -r[2]]),
      });
    }
  }
  return maps;
})();

/** Conjugate an algorithm by one of the 24 cube rotations and optional L/R mirror (48 symmetries). */
export function algVariant(
  alg: readonly SunMove[],
  rotationIndex: number,
  mirror: boolean,
): SunMove[] {
  const map = CUBE_FACE_ROTATIONS[((rotationIndex % 24) + 24) % 24];
  return alg.map((m) => {
    let f = m.face;
    if (mirror) {
      if (f === 'R') f = 'L';
      else if (f === 'L') f = 'R';
    }
    return {
      face: map[f],
      steps: mirror && m.steps !== 4 ? -m.steps : m.steps,
    };
  });
}

export interface SunScrambleOptions {
  /** Phase 1: random 90°/180° turns to scramble the 3×3 outer frame. */
  readonly macroTurns: number;
  /** Phase 2: cube-preserving sun-pattern rounds. */
  readonly sunRounds: number;
  /** Phase 2: cube-preserving center-triangle rounds. */
  readonly centerTriRounds: number;
  /** Phase 2: cube-preserving kite 3-cycle pairs. */
  readonly kitePairs: number;
  /** Phase 3: shape-shifting jumble algorithms that exit cube shape. */
  readonly shapeShifts: number;
  /** Phase 4: free legal 45°/90°/180° jumble turns after shape-shifting. */
  readonly freeJumbles: number;
}

export const DEFAULT_SUN_SCRAMBLE: SunScrambleOptions = {
  macroTurns: 14,
  sunRounds: 3,
  centerTriRounds: 4,
  kitePairs: 2,
  shapeShifts: 2,
  freeJumbles: 8,
};

export const CUBE_SUN_SCRAMBLE: SunScrambleOptions = {
  macroTurns: 14,
  sunRounds: 3,
  centerTriRounds: 4,
  kitePairs: 2,
  shapeShifts: 0,
  freeJumbles: 0,
};

export interface SunScramble {
  readonly moves: SunMove[];
  readonly text: string;
  readonly state: SunState;
}

/**
 * Scramble either the standard 122-piece MF8 Sun Cube or the 98-piece Bandaged Sun Cube:
 *   1. Macro 90°/180° face turns to mix the 3×3 frame;
 *   2. Cube-preserving orbit-mixing algorithms interleaved with macro turns;
 *   3. Shape-shifting jumble algorithms;
 *   4. Free 45°/90°/180° jumble moves preferring states with >= 2 open faces.
 */
export function generateSunScramble(
  variant: SunVariantId = 'standard',
  seed = Date.now(),
  opts: SunScrambleOptions = DEFAULT_SUN_SCRAMBLE,
  fromState?: SunState,
): SunScramble {
  const rng = mulberry32(seed);
  let state = fromState ? fromState.clone() : SunState.solved(variant);
  const moves: SunMove[] = [];
  const groups: string[] = [];

  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const shuffle = <T>(xs: T[]): T[] => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  };

  const commit = (
    seq: readonly SunMove[],
    wrap: boolean,
    accept?: (trial: SunState) => boolean,
  ): boolean => {
    if (seq.length === 0) return true;
    const trial = state.clone();
    for (const mv of seq) {
      if (!trial.apply(mv)) return false;
    }
    if (accept && !accept(trial)) return false;
    state = trial;
    moves.push(...seq);
    groups.push(wrap ? `(${formatAlgorithm(seq)})` : formatAlgorithm(seq));
    return true;
  };

  const commitVariant = (
    alg: readonly SunMove[],
    accept?: (trial: SunState) => boolean,
  ): boolean => {
    const order = shuffle(Array.from({ length: 48 }, (_, k) => k));
    return order.some((v) => commit(algVariant(alg, v >> 1, (v & 1) === 1), true, accept));
  };

  let lastMacroFace: FaceId | null = null;
  const pushMacroTurns = (n: number) => {
    const seq: SunMove[] = [];
    for (let i = 0; i < n; i++) {
      const candidates = FACE_ORDER.filter((f) => f !== lastMacroFace);
      const legal: SunMove[] = [];
      for (const face of candidates) {
        for (const steps of [2, -2, 4]) {
          if (state.checkTurn(face, steps).ok) legal.push({ face, steps });
        }
      }
      if (legal.length === 0) break;
      const mv = pick(legal);
      state.apply(mv);
      seq.push(mv);
      lastMacroFace = mv.face;
    }
    if (seq.length > 0) {
      moves.push(...seq);
      groups.push(formatAlgorithm(seq));
    }
  };

  if (variant === 'bandaged') {
    // Phase 1 (bandaged): Orbit-mixing algorithms first (while faces are aligned) interleaved with macro turns.
    const bandagedPool = shuffle([
      ...Array<readonly SunMove[]>(opts.sunRounds).fill(BANDAGED_SUN_UD),
      ...Array<readonly SunMove[]>(opts.sunRounds).fill(BANDAGED_SUN_RL),
      ...Array<readonly SunMove[]>(opts.centerTriRounds).fill(BANDAGED_ORBIT_MIX),
    ]);
    for (const alg of bandagedPool) {
      if (commitVariant(alg, (t) => t.isCube())) {
        pushMacroTurns(2);
      }
    }
    pushMacroTurns(opts.macroTurns);
  } else {
    // Phase 1 (standard): Macro 3×3 scramble.
    pushMacroTurns(opts.macroTurns);

    // Phase 2: Cube-preserving orbit-mixing algorithms interleaved with macro turns.
    const phase2Algs = shuffle([
      ...Array<readonly SunMove[]>(opts.sunRounds).fill(SUN_PATTERN),
      ...Array<readonly SunMove[]>(opts.centerTriRounds).fill(CENTER_TRI_CYCLE),
      ...Array<readonly SunMove[]>(opts.kitePairs).fill(KITE_CYCLE_R),
      ...Array<readonly SunMove[]>(opts.kitePairs).fill(KITE_CYCLE_L),
    ]);
    for (const alg of phase2Algs) {
      if (commitVariant(alg, (t) => t.isCube())) {
        pushMacroTurns(2);
      }
    }
  }

  // Phase 3: Shape-shifting jumble algorithms.
  const shiftPool: readonly (readonly SunMove[])[] =
    variant === 'bandaged'
      ? [BANDAGED_SHIFT_U, BANDAGED_SHIFT_R]
      : [OUTER_JUMBLE, JUMBLE_CROSS, JUMBLE_FLIP];
  for (let i = 0; i < opts.shapeShifts; i++) {
    const primary = shiftPool[i % shiftPool.length];
    if (!commitVariant(primary, (t) => !t.isCube())) {
      commitVariant(variant === 'bandaged' ? BANDAGED_SHIFT_U : JUMBLE_FLIP, (t) => !t.isCube());
    }
  }

  // Phase 4: Free 45°/90°/180° jumble moves, preferring turns that leave >= 2 faces free.
  const freeSeq: SunMove[] = [];
  let prevFreeFace: FaceId | null = moves.length > 0 ? moves[moves.length - 1].face : null;
  for (let i = 0; i < opts.freeJumbles; i++) {
    const nonSame: SunMove[] = [];
    for (const face of FACE_ORDER) {
      if (face === prevFreeFace) continue;
      for (const steps of [1, -1, 2, -2, 4]) {
        if (moves.length > 0) {
          const inv = invertMove(moves[moves.length - 1]);
          if (inv.face === face && inv.steps === steps) continue;
        }
        if (state.checkTurn(face, steps).ok) nonSame.push({ face, steps });
      }
    }
    if (nonSame.length === 0) break;

    const openMoves = nonSame.filter((mv) => {
      const trial = state.clone();
      trial.apply(mv);
      return FACE_ORDER.filter((f) => trial.legalStepsForFace(f).length > 0).length >= 2;
    });
    const pool = openMoves.length > 0 ? openMoves : nonSame;
    const mv = pick(pool);
    state.apply(mv);
    moves.push(mv);
    freeSeq.push(mv);
    prevFreeFace = mv.face;
  }

  if ((opts.shapeShifts > 0 || opts.freeJumbles > 0) && state.isCube()) {
    const quarter45 = shuffle(
      FACE_ORDER.flatMap((face): SunMove[] => [
        { face, steps: 1 },
        { face, steps: -1 },
      ]),
    ).find((mv) => state.checkTurn(mv.face, mv.steps).ok);
    if (quarter45) {
      state.apply(quarter45);
      moves.push(quarter45);
      freeSeq.push(quarter45);
    }
  }

  if (freeSeq.length > 0) {
    groups.push(formatAlgorithm(freeSeq));
  }

  return { moves, text: groups.filter(Boolean).join(' '), state };
}
