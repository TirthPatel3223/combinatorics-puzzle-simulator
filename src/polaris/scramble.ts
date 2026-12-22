import { TIMING } from './config';
import { CORNERS } from './geometry';
import { type AppliedTurn, turnFor } from './notation';
import type { PolarisModel } from './pieces';
import { PolarisState } from './state';

/**
 * Proper physical scramble for the MFJS MeiLong Polaris Cube.
 *
 * A random walk from solved cannot scramble a Polaris Cube properly: at cube shape (0°), all
 * 4 Skewb cuts are blocked, and randomly returning corners to 0° mod 120° during mixing freezes
 * Skewb turns. Following how solvers and manufacturers scramble the physical puzzle:
 *
 *   1. Unlock: Twist all 8 corners by random odd multiples of 60° (+60°, -60°, or 180°). Every
 *      corner now sits at 60° mod 120°, unlocking all 4 Skewb axes simultaneously.
 *   2. Skewb + Edge Mix: Alternate random ±120° Skewb turns (never two on the same body diagonal
 *      in a row) with random ±120° corner twists (`ufr2` / `ufr2'`). Because +60° ± 120° stays at
 *      60° mod 120°, all Skewb cuts remain unlocked while cycling which edge triangles sit across
 *      each Skewb plane—thoroughly mixing all 6 centers, 8 corners, and both 12-edge orbits.
 *   3. Final Corner Twist: Give each of the 8 corners a random twist (0°, ±60°, ±120°, 180° relative
 *      to its current skewed state) so the final scrambled state has realistic shape-shifting.
 */

export type Rng = () => number;

export interface ScrambleOptions {
  readonly skewbTurns: number;
  readonly keepCubeShape?: boolean;
}

export const DEFAULT_SCRAMBLE: ScrambleOptions = {
  skewbTurns: TIMING.scrambleSkewbTurns,
  keepCubeShape: false,
};

export interface Scramble {
  readonly turns: readonly AppliedTurn[];
  readonly text: string;
}

/** Body diagonal 0..3 shared by opposite corners. */
const diagonalOf = (cornerId: number): number => {
  const [sx, sy, sz] = CORNERS[cornerId].sign;
  return (sy * sx > 0 ? 0 : 2) + (sz * sx > 0 ? 0 : 1);
};

export function generateScramble(
  model: PolarisModel,
  rng: Rng = Math.random,
  opts: ScrambleOptions = DEFAULT_SCRAMBLE,
): Scramble {
  const state = PolarisState.solved(model);
  const turns: AppliedTurn[] = [];

  const push = (t: AppliedTurn) => {
    state.apply(t);
    turns.push(t);
  };

  // Stage 1: Unlock all 8 corners with odd multiples of 60° (+60°, -60°, 180°)
  for (const c of CORNERS) {
    const r = rng();
    const t =
      r < 0.4
        ? turnFor(c.twistName, 1, 60)
        : r < 0.8
          ? turnFor(c.twistName, -1, 60)
          : turnFor(c.twistName, 1, 180);
    push(t);
  }

  // Stage 2: Interleave ±120° Skewb turns with ±120° corner twists (which preserve Skewb unlock!)
  let lastDiag = -1;
  for (let i = 0; i < opts.skewbTurns; i++) {
    // Pick a Skewb corner not on the same body diagonal as the previous Skewb turn
    let ci: number;
    do {
      ci = Math.floor(rng() * CORNERS.length);
    } while (diagonalOf(ci) === lastDiag);
    lastDiag = diagonalOf(ci);
    push(turnFor(CORNERS[ci].name, rng() < 0.5 ? 1 : -1, 120));

    // Twist 1 or 2 random corners by ±120° to swap which edge triangle crosses each Skewb cut
    const twists = rng() < 0.35 ? 2 : 1;
    for (let k = 0; k < twists; k++) {
      const tc = CORNERS[Math.floor(rng() * CORNERS.length)];
      push(turnFor(tc.twistName, rng() < 0.5 ? 1 : -1, 120));
    }
  }

  // Stage 3: Final corner twists
  if (opts.keepCubeShape) {
    // Return all 8 corners to cube shape (0° mod 120°) with random ±60° or 180° unskew
    for (const c of CORNERS) {
      const r = rng();
      push(r < 0.4 ? turnFor(c.twistName, 1, 60) : r < 0.8 ? turnFor(c.twistName, -1, 60) : turnFor(c.twistName, 1, 180));
    }
  } else {
    // Every corner now sits half way between two cube positions. Turn each by a random amount, but let
    // at most two of the eight fall back into line, so the shape stays thoroughly shifted.
    const loose = new Set([Math.floor(rng() * 8), Math.floor(rng() * 8)]);
    for (const c of CORNERS) {
      const r = rng();
      const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
      if (loose.has(c.id) && r < 0.5) push(turnFor(c.twistName, dir, r < 0.17 ? 180 : 60));
      else if (r < 0.67) push(turnFor(c.twistName, dir, 120));
    }
  }

  return { turns, text: turns.map((t) => t.label).join(' ') };
}
