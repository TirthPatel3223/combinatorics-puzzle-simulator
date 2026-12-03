import { MOVE_SPECS, type MoveToken } from './moves';
import { formatSequence } from './notation';
import { CrazyBadState, type Move } from './state';

export interface CrazyBadScrambleResult {
  readonly moves: Move[];
  /** Human-readable notation with algorithmic cap-mixing blocks grouped in parentheses. */
  readonly text: string;
  /** Short badge describing the scrambling method. */
  readonly tag: string;
}

/**
 * Seeded two-phase algorithmic scramble generator for the CrazyBad 4×4×5 Cuboid:
 *
 *   Why naive random walks AND naive opposite-column swaps `(R2 D2 L2 D2 R2)` fail:
 *     1. Every 4×4×4 core turn carries each cap piece rigidly glued to its underlying core host.
 *        Only `U` detaches caps from hosts — and `U` is bandaged whenever fewer than 16 caps sit on +Y.
 *     2. Simple opposite-column swaps like `(R2 D2 L2 D2 R2)` or `(2R2 D2 2L2 D2 2R2)` act as a rigid
 *        180° rotation (`U2`) on the 4 corners, on the 4 edge pairs, and on the 4 inner centers — leaving
 *        corners cyclic, all 4×4 cap edge-pairs intact, and the inner 2×2 center block unsolved only up to D4!
 *
 *   Phase 1 — Full-orbit algorithmic cap mixing (cuboid-preserving):
 *     Interleaves independent `U` and `Uw` turns with three verified cuboid-preserving algorithms that
 *     each return all 16 caps flush to `+Y` (keeping `U` 100% unlocked):
 *       • Outer 7-move J-Swap `(R2 D R2 D2 F2 D R2)` (and all 8 rotational/mirror variants):
 *           swaps two adjacent cap corners + two adjacent cap edge pairs (generates all S4 corner perms).
 *       • Inner 7-move Wing-Splitter & 2-Center Swap `(2R2 D 2R2 D2 2F2 D 2R2)` (all 8 variants):
 *           swaps two adjacent inner cap centers (breaking D4 -> full S4!) AND splits all 4/4 wing pairs.
 *       • Pure 9-move 3-Corner Cycle Aa-perm `(R B' R F2 R' B R F2 R2)` (4 rotational variants):
 *           decouples corner permutation from wings and inner centers.
 *
 *   Phase 2 — Full shape-shifting scramble (4×4×4 core):
 *     Random 90°/180° turns across all 12 core slices (`Uw, 3U, 2D, D, R, 2R, 2L, L, F, 2F, 2B, B`),
 *     scattering the deeply-scrambled 16 cap pieces across all 6 faces into a genuinely shape-shifted,
 *     bandaged state.
 */

const AMOUNTS: readonly (-1 | 1 | 2)[] = [1, -1, 2];

const CORE_SLICES: readonly MoveToken[] = [
  'Uw', '3U', '2D', 'D',
  'R', '2R', '2L', 'L',
  'F', '2F', '2B', 'B',
];

function jSwap(a: MoveToken, b: MoveToken, dDir: 1 | -1): readonly Move[] {
  return [
    { token: a, amount: 2 },
    { token: 'D', amount: dDir },
    { token: a, amount: 2 },
    { token: 'D', amount: 2 },
    { token: b, amount: 2 },
    { token: 'D', amount: dDir },
    { token: a, amount: 2 },
  ];
}

/** 7-move outer cap J-swaps: swap 2 adjacent corners + 2 adjacent edge pairs, returning 16/16 caps to +Y. */
const OUTER_J_SWAPS: readonly (readonly Move[])[] = [
  jSwap('R', 'F', 1),
  jSwap('F', 'L', 1),
  jSwap('L', 'B', 1),
  jSwap('B', 'R', 1),
  jSwap('R', 'B', -1),
  jSwap('F', 'R', -1),
  jSwap('L', 'F', -1),
  jSwap('B', 'L', -1),
];

/** 7-move inner cap swaps: swap 2 adjacent inner centers + split all 4/4 wing-edge pairs, returning 16/16 caps to +Y. */
const INNER_WING_CENTER_SWAPS: readonly (readonly Move[])[] = [
  jSwap('2R', '2F', 1),
  jSwap('2F', '2L', 1),
  jSwap('2L', '2B', 1),
  jSwap('2B', '2R', 1),
  jSwap('2R', '2B', -1),
  jSwap('2F', '2R', -1),
  jSwap('2L', '2F', -1),
  jSwap('2B', '2L', -1),
];

function aaPerm(a: MoveToken, b: MoveToken, c: MoveToken): readonly Move[] {
  // Pure 3-corner cycle on +Y (zero Uw/D moves): `a b' a c2 a' b a c2 a2`
  return [
    { token: a, amount: 1 },
    { token: b, amount: -1 },
    { token: a, amount: 1 },
    { token: c, amount: 2 },
    { token: a, amount: -1 },
    { token: b, amount: 1 },
    { token: a, amount: 1 },
    { token: c, amount: 2 },
    { token: a, amount: 2 },
  ];
}

/** 9-move pure 3-corner cycles on +Y using only outer side faces (decouples corners from wings & centers). */
const CORNER_3CYCLES: readonly (readonly Move[])[] = [
  aaPerm('R', 'B', 'F'),
  aaPerm('F', 'R', 'L'),
  aaPerm('L', 'F', 'B'),
  aaPerm('B', 'L', 'R'),
];

export interface ScrambleOptions {
  /** Number of cuboid-preserving cap-layer mixing rounds (default 3; each round mixes outer + inner cap orbits). */
  readonly capMixRounds?: number;
  /** Number of random 4×4×4 shape-shifting core turns (default 22). */
  readonly shapeShiftTurns?: number;
}

export function generateDetailedScramble(rng: () => number, opts: ScrambleOptions = {}): CrazyBadScrambleResult {
  const capMixRounds = opts.capMixRounds ?? 3;
  const shapeShiftTurns = opts.shapeShiftTurns ?? 22;
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];

  const moves: Move[] = [];
  const groups: string[] = [];
  const state = CrazyBadState.solved();

  const applyOne = (m: Move) => {
    state.apply(m, true);
    moves.push(m);
  };

  const applyBlock = (seq: readonly Move[]) => {
    for (const m of seq) {
      state.apply(m, true);
      moves.push(m);
    }
    groups.push(`(${formatSequence(seq)})`);
  };

  // Phase 1: Full-orbit cap-layer mixing while U is unlocked.
  // Each round executes an outer J-swap (corners + edges) AND an inner wing/center swap (splits edge
  // pairs + breaks inner 2×2 center block out of D4), interleaved with U and Uw turns.
  let prevOuter = -1;
  let prevInner = -1;
  for (let r = 0; r < capMixRounds; r++) {
    const u1: Move = { token: 'U', amount: pick(AMOUNTS) };
    applyOne(u1);
    groups.push(formatSequence([u1]));

    let oi = Math.floor(rng() * OUTER_J_SWAPS.length);
    if (oi === prevOuter) oi = (oi + 1) % OUTER_J_SWAPS.length;
    prevOuter = oi;
    applyBlock(OUTER_J_SWAPS[oi]);

    const u2: Move = { token: 'U', amount: pick(AMOUNTS) };
    applyOne(u2);
    groups.push(formatSequence([u2]));

    let ii = Math.floor(rng() * INNER_WING_CENTER_SWAPS.length);
    if (ii === prevInner) ii = (ii + 1) % INNER_WING_CENTER_SWAPS.length;
    prevInner = ii;
    applyBlock(INNER_WING_CENTER_SWAPS[ii]);

    // Rotate core hosts independently between rounds.
    const uwMove: Move = { token: 'Uw', amount: pick(AMOUNTS) };
    applyOne(uwMove);
    groups.push(formatSequence([uwMove]));
  }

  if (capMixRounds > 0) {
    // Decouple corner permutation from edge/center parity with a pure 3-corner cycle + final U spin.
    const uPre: Move = { token: 'U', amount: pick(AMOUNTS) };
    applyOne(uPre);
    groups.push(formatSequence([uPre]));

    applyBlock(pick(CORNER_3CYCLES));

    const finalU: Move = { token: 'U', amount: pick(AMOUNTS) };
    applyOne(finalU);
    groups.push(formatSequence([finalU]));
  }

  // Phase 2: Shape-shifting random walk on all 12 core slices.
  const phase2: Move[] = [];
  let lastAxis: string | null = moves.length ? MOVE_SPECS[moves[moves.length - 1].token].axis : null;
  for (let i = 0; i < shapeShiftTurns; i++) {
    const choices = CORE_SLICES.filter((t) => MOVE_SPECS[t].axis !== lastAxis);
    const token = pick(choices);
    const m: Move = { token, amount: pick(AMOUNTS) };
    applyOne(m);
    phase2.push(m);
    lastAxis = MOVE_SPECS[token].axis;
  }

  // Guarantee the scramble actually shape-shifts (if shapeShiftTurns > 0 and somehow landed back in cuboid shape).
  if (shapeShiftTurns > 0 && state.isCuboidShape()) {
    const nudge: Move = { token: 'R', amount: 1 };
    applyOne(nudge);
    phase2.push(nudge);
  }
  if (phase2.length > 0) groups.push(formatSequence(phase2));

  return {
    moves,
    text: groups.join(' '),
    tag: 'cap-swap algs · 4×4×4 shape-shift',
  };
}

export function generateScramble(rng: () => number, opts: ScrambleOptions = {}): Move[] {
  return generateDetailedScramble(rng, opts).moves;
}
