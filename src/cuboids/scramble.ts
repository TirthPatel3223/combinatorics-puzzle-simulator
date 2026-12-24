import type { AxisId } from './geometry';
import type { CuboidModel } from './model';
import type { SliceSpec } from './moves';
import { formatSequence, invertMove as invert } from './notation';
import { type CuboidMove, CuboidState, type TurnAmount } from './state';

export interface CuboidScrambleResult {
  readonly moves: CuboidMove[];
  /** Human-readable notation with algorithmic blocks grouped in parentheses (parses cleanly in Algorithm box). */
  readonly text: string;
  /** Short badge describing the scrambling method used for this cuboid class. */
  readonly tag: string;
}

const QUARTER_OR_HALF: readonly TurnAmount[] = [1, -1, 2];
const QUARTERS: readonly TurnAmount[] = [1, -1];

/** Lengths of a scramble of the cuboids with circles: measured in tests/cuboids/circleScramble.test.ts. */
export const OPEN_TURNS = { base: 30, perPiece: 0.8, finale: 16 };

interface OppositePair {
  readonly axis: AxisId;
  readonly pos: SliceSpec;
  readonly neg: SliceSpec;
}

/** Find symmetric opposite slice pairs (same axis, cut = +c and cut = -c, depth equal). */
function symmetricPairs(st: CuboidState): OppositePair[] {
  const out: OppositePair[] = [];
  for (const axis of ['Y', 'X', 'Z'] as const) {
    const list = st.catalog.byAxis[axis];
    for (const pos of list) {
      if (pos.side !== 1) continue;
      const neg = list.find((s) => s.side === -1 && s.cut === -pos.cut);
      if (neg) out.push({ axis, pos, neg });
    }
  }
  return out;
}

/**
 * Authentic multi-phase algorithmic cuboid scrambler.
 *
 * Why naive random walks fail on cuboids (just like on Curvy Copter Plus):
 *   1. On Extended & Cubic cuboids (Extended 3×5×7, Cubic 3×3×5/7/9), a single 90° turn immediately
 *      straddle-bandages the outer thin layers; a random walk gets trapped in the inner 3×3×3 core
 *      and leaves the outer strips solved in solid stripes.
 *   2. On Center-Shifted iCubes (CrazyBad 4×4×5, WitEden 3×3×5 II / 3×3×6 II / 2×2×3 Shift /
 *      2×2×5 Shift, Calvin's 3×3×4 i-Cube), even a bare `R2` shifts top caps to the bottom and
 *      bandages `U`/`2U`; naive opposite-column flips `(R2 D2 L2 D2 R2)` only act as `U2` on the
 *      4 corners and 4 inner centers, so separating caps and permuting every orbit requires the
 *      7-move Cap J-Swap `(R2 D R2 D2 F2 D R2)`, inner wing/center swaps on 4×4×5, and Aa-perm
 *      3-corner cycles — each returning all caps flush to `+Y` so `U`/`2U`/`D` unlock!
 *   3. On Shape-Shifting Towers (2×2×4, 2×2×6, 3×3×5, 3×3×7, 3×3×9, 4×4×6) and Bricks (2×4×6,
 *      5×5×3, 2×3×4, 3×4×5, 4×5×6), thorough scrambling requires mixing every layer in cuboid
 *      shape with swap/conjugate algorithms BEFORE releasing into full shape-shifting.
 *
 * Every algorithmic block is committed atomically against a live `CuboidState`, so 100% of moves
 * are physically legal, collision-free, and exactly invertible.
 */
export function generateDetailedScramble(model: CuboidModel, rng: () => number): CuboidScrambleResult {
  const st = CuboidState.solved(model);
  const slices = st.catalog.primary;
  if (slices.length === 0) return { moves: [], text: '', tag: 'empty' };

  const moves: CuboidMove[] = [];
  const groups: string[] = [];

  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const shuffle = <T>(arr: readonly T[]): T[] => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /** Atomically validate and apply a sequence (all or nothing). */
  const commit = (seq: readonly CuboidMove[], wrap: boolean, accept?: (after: CuboidState) => boolean): boolean => {
    if (seq.length === 0) return false;
    const trial = st.clone();
    for (const m of seq) {
      if (!trial.checkMove(m.token, m.amount).ok) return false;
      trial.apply(m, false);
    }
    if (accept && !accept(trial)) return false;
    for (const m of seq) st.apply(m, false);
    moves.push(...seq);
    groups.push(wrap ? `(${formatSequence(seq)})` : formatSequence(seq));
    return true;
  };

  /**
   * For the cuboids with circles. A layer with a circle only turns while the circle is whole, and most turns of the sides end that,
   * so a random walk soon turns nothing but sides. Here the first part is made of blocks that end in an open position, one where every
   * layer that turns at the start still does: single turns, conjugates (S X S') and commutators (S X S' X'). In between, any shape goes.
   * The second part is a plain walk over all turns that are free, which leaves the puzzle in one of its shapes.
   */
  function openScramble(): void {
    const first = slices.filter((s) => s.beyond === undefined && st.checkMove(s.token, s.quarterAllowed ? 1 : 2).ok);
    const open = (s: CuboidState) => first.every((x) => s.checkMove(x.token, x.quarterAllowed ? 1 : 2).ok);
    const used = new Map<string, number>(slices.map((s) => [s.token, 0]));
    const turnOf = (s: SliceSpec): CuboidMove => ({ token: s.token, amount: s.quarterAllowed ? pick(QUARTER_OR_HALF) : 2 });
    /** Any layer but the last one, those turned least before the others. */
    const next = (last: string): SliceSpec => {
      const a = pick(slices);
      const b = pick(slices);
      const s = used.get(a.token)! <= used.get(b.token)! ? a : b;
      return s.token === last ? next(last) : s;
    };
    const back = (seq: readonly CuboidMove[]) => seq.slice().reverse().map(invert);
    const target = OPEN_TURNS.base + OPEN_TURNS.perPiece * model.pieces.length;
    for (let tries = 0; moves.length < target && tries < 4000; tries++) {
      let last = moves.length ? moves[moves.length - 1].token : '';
      const kind = rng();
      const setup: CuboidMove[] = [];
      const length = kind < 0.35 ? 0 : 1 + Math.floor(rng() * 3);
      for (let k = 0; k < length; k++) {
        const m = turnOf(next(last));
        setup.push(m);
        last = m.token;
      }
      const x = turnOf(next(last));
      const seq = length === 0 ? [x] : [...setup, x, ...back(setup), ...(kind > 0.8 ? [invert(x)] : [])];
      if (commit(seq, length > 0, open)) for (const m of seq) used.set(m.token, used.get(m.token)! + 1);
    }
    const walk: CuboidMove[] = [];
    let last = moves.length ? moves[moves.length - 1].token : '';
    for (let k = 0; k < OPEN_TURNS.finale; k++) {
      const free = slices.filter((s) => s.token !== last).map(turnOf).filter((m) => st.checkMove(m.token, m.amount).ok);
      if (free.length === 0) break;
      const m = pick(free);
      st.apply(m, true);
      moves.push(m);
      walk.push(m);
      last = m.token;
    }
    if (walk.length) groups.push(formatSequence(walk));
  }

  /** Commit a single legal move if valid. */
  const stepOne = (m: CuboidMove): boolean => commit([m], false);

  /** Append `count` random legal cuboid-preserving moves (180° on all axes; 90° on equal-cross-section axes). */
  const cuboidPreservingWalk = (count: number, preferSlices?: readonly SliceSpec[]) => {
    const { X, Y, Z } = model.spec.widths;
    const shiftY = model.spec.shiftY ?? 0;
    const eq = (a: readonly number[], b: readonly number[]) =>
      a.length === b.length && a.every((v, i) => v === b[i]);
    const squareAxis: Record<AxisId, boolean> = {
      X: shiftY === 0 && eq(Y, Z),
      Y: eq(X, Z),
      Z: shiftY === 0 && eq(X, Y),
    };

    const pool = preferSlices && preferSlices.length > 0 ? preferSlices : slices;
    let prevTok = moves.length ? moves[moves.length - 1].token : '';
    let prevAxis: AxisId | null = prevTok ? st.sliceFor(prevTok).axis : null;

    // Ensure every slice in `pool` is visited early when `count` is large enough.
    const mustVisit = shuffle(pool);
    const localSeq: CuboidMove[] = [];

    for (let k = 0; k < count; k++) {
      const cands: CuboidMove[] = [];
      const targetSlice = k < mustVisit.length ? mustVisit[k] : null;
      const iter = targetSlice ? [targetSlice, ...pool] : pool;

      for (const s of iter) {
        if (s.token === prevTok) continue;
        // On center-shifted towers, bare X/Z 180° turns break cuboid shape (they move top caps to bottom).
        if (shiftY !== 0 && s.axis !== 'Y') continue;

        const amts: readonly TurnAmount[] =
          s.quarterAllowed && squareAxis[s.axis] ? QUARTER_OR_HALF : [2];
        const w = (targetSlice && s.token === targetSlice.token ? 6 : 1) * (s.axis === prevAxis ? 1 : 3);
        for (const amount of amts) {
          if (!st.checkMove(s.token, amount).ok) continue;
          for (let r = 0; r < w; r++) cands.push({ token: s.token, amount });
        }
        if (targetSlice && s.token === targetSlice.token && cands.length > 0) break;
      }
      if (cands.length === 0) break;
      const chosen = pick(cands);
      st.apply(chosen, true);
      moves.push(chosen);
      localSeq.push(chosen);
      prevTok = chosen.token;
      prevAxis = st.sliceFor(chosen.token).axis;
    }
    if (localSeq.length > 0) groups.push(formatSequence(localSeq));
  };

  /**
   * Classic cuboid piece-swap algorithm `(V2 H V2 H' V2)` or `(V2 H2 V2 H2 V2 H2)`:
   * breaks up corner/edge pairs across independent horizontal layers while staying in cuboid shape.
   */
  const tryDominoSwap = (vert: SliceSpec, horiz: SliceSpec): boolean => {
    const dir = pick(QUARTERS);
    const inv: TurnAmount = dir === 1 ? -1 : 1;
    const useOpp = !horiz.quarterAllowed || rng() < 0.3;
    const seq: CuboidMove[] = useOpp
      ? [
          { token: vert.token, amount: 2 },
          { token: horiz.token, amount: 2 },
          { token: vert.token, amount: 2 },
          { token: horiz.token, amount: 2 },
          { token: vert.token, amount: 2 },
          { token: horiz.token, amount: 2 },
        ]
      : [
          { token: vert.token, amount: 2 },
          { token: horiz.token, amount: dir },
          { token: vert.token, amount: 2 },
          { token: horiz.token, amount: inv },
          { token: vert.token, amount: 2 },
        ];
    return commit(seq, true, (after) => after.isCuboidShape());
  };

  /**
   * Symmetric Axis-Crossing Orbit-Exchange Conjugate: `(A B_opp' M2 A' B_opp)`!
   * Rotates both opposite slices `A` and `B_opp` 90° in the SAME spatial direction, swaps their
   * halves across a perpendicular slice `M` via `M2`, then rotates both back — exchanging pieces
   * between orthogonal axes / orbits while snapping 100% back into unbandaged cuboid shape!
   */
  const tryOrbitExchange = (pair: OppositePair, perpMid: SliceSpec): boolean => {
    const dir = pick(QUARTERS);
    const inv: TurnAmount = dir === 1 ? -1 : 1;
    // Note: pos has side=+1, neg has side=-1. Same spatial rotation => pos gets `dir`, neg gets `inv`!
    const seq: CuboidMove[] = [
      { token: pair.pos.token, amount: dir },
      { token: pair.neg.token, amount: inv },
      { token: perpMid.token, amount: 2 },
      { token: pair.pos.token, amount: inv },
      { token: pair.neg.token, amount: dir },
    ];
    return commit(seq, true, (after) => after.isCuboidShape());
  };

  /**
   * Random legal shape-shifting finale favoring 90° turns on alternating axes.
   * When `startOuterFirst` is true, kicks off with an outer slice 90° turn so dramatic shape-shifting
   * and bandaging happen immediately.
   */
  const shapeShiftFinale = (count: number, preferPool?: readonly SliceSpec[], startOuterFirst = false) => {
    const pool = preferPool && preferPool.length > 0 ? preferPool : slices;
    const localSeq: CuboidMove[] = [];
    let prevTok = moves.length ? moves[moves.length - 1].token : '';
    let prevAxis: AxisId | null = prevTok ? st.sliceFor(prevTok).axis : null;

    if (startOuterFirst) {
      const outerQuarter = shuffle(
        pool.filter((s) => s.quarterAllowed && s.depth === 1 && s.token !== prevTok),
      );
      for (const s of outerQuarter) {
        const amt = pick(QUARTERS);
        if (st.checkMove(s.token, amt).ok) {
          const m: CuboidMove = { token: s.token, amount: amt };
          st.apply(m, true);
          moves.push(m);
          localSeq.push(m);
          prevTok = s.token;
          prevAxis = s.axis;
          break;
        }
      }
    }

    for (let k = 0; k < count; k++) {
      const cands: CuboidMove[] = [];
      for (const s of pool) {
        if (s.token === prevTok) continue;
        const amts: readonly TurnAmount[] = s.quarterAllowed ? QUARTER_OR_HALF : [2];
        const axisW = s.axis === prevAxis ? 1 : 3;
        for (const amount of amts) {
          if (!st.checkMove(s.token, amount).ok) continue;
          const qW = s.quarterAllowed && amount !== 2 ? 2 : 1;
          const w = axisW * qW;
          for (let r = 0; r < w; r++) cands.push({ token: s.token, amount });
        }
      }
      if (cands.length === 0) break;
      const chosen = pick(cands);
      st.apply(chosen, true);
      moves.push(chosen);
      localSeq.push(chosen);
      prevTok = chosen.token;
      prevAxis = st.sliceFor(chosen.token).axis;
    }

    // Guarantee genuine shape-shifting if we somehow landed back in cuboid shape.
    if (st.isCuboidShape()) {
      for (const s of shuffle(pool.filter((sl) => sl.quarterAllowed))) {
        const amt = pick(QUARTERS);
        const trial = st.clone();
        if (trial.checkMove(s.token, amt).ok) {
          trial.apply({ token: s.token, amount: amt }, false);
          if (!trial.isCuboidShape()) {
            const m: CuboidMove = { token: s.token, amount: amt };
            st.apply(m, true);
            moves.push(m);
            localSeq.push(m);
            break;
          }
        }
      }
    }

    if (localSeq.length > 0) groups.push(formatSequence(localSeq));
  };

  if (model.spec.circles) {
    openScramble();
    return { moves, text: groups.join(' '), tag: 'every layer, then shapes' };
  }

  const rule = model.spec.rule;
  const ySlices = st.catalog.byAxis.Y;
  const sideSlices = [...st.catalog.byAxis.X, ...st.catalog.byAxis.Z];
  let tag = 'algorithmic';

  // ===========================================================================
  // CLASS 1: DOMINO / NON-SHAPESHIFTING CUBOIDS, IDEAL CUBES & FLOPPIES
  // ===========================================================================
  if (rule === 'domino') {
    if (model.spec.family === 'cubes') {
      // A cube never bandages and turns 90° everywhere, so plain random turns mix it, as in competitions.
      const n = model.spec.widths.X.length;
      tag = 'random turns';
      const len = n === 2 ? 11 : n === 3 ? 25 : 20 * (n - 2);
      const seq: CuboidMove[] = [];
      let last: AxisId | null = null;
      for (let k = 0; k < len; k++) {
        const s = pick(slices.filter((x) => x.axis !== last));
        const m: CuboidMove = { token: s.token, amount: pick(QUARTER_OR_HALF) };
        st.apply(m, true);
        moves.push(m);
        seq.push(m);
        last = s.axis;
      }
      groups.push(formatSequence(seq));
    } else if (ySlices.length === 0) {
      // Flat 1×N×M floppy: strictly alternate X and Z 180° slices across every depth.
      tag = 'alternating 180°';
      const xList = st.catalog.byAxis.X;
      const zList = st.catalog.byAxis.Z;
      const len = Math.max(12, slices.length * 3);
      let useX = rng() < 0.5;
      const seq: CuboidMove[] = [];
      for (let k = 0; k < len; k++) {
        const axisList = useX ? xList : zList;
        const s = pick(axisList);
        const m: CuboidMove = { token: s.token, amount: 2 };
        if (st.checkMove(m.token, m.amount).ok) {
          st.apply(m, true);
          moves.push(m);
          seq.push(m);
        }
        useX = !useX;
      }
      if (seq.length) groups.push(formatSequence(seq));
    } else if (sideSlices.length === 0) {
      // 1×1×2 and 1×1×3 Ideal Cubes: independent horizontal 90°/180° turns on Y slices only.
      tag = 'layer rotations';
      const len = Math.max(4, ySlices.length * 3);
      const seq: CuboidMove[] = [];
      let prevTok = '';
      for (let k = 0; k < len; k++) {
        const pool = ySlices.filter((s) => s.token !== prevTok);
        const s = pick(pool.length ? pool : ySlices);
        const amount = pick(QUARTER_OR_HALF);
        if (st.checkMove(s.token, amount).ok) {
          const m: CuboidMove = { token: s.token, amount };
          st.apply(m, true);
          moves.push(m);
          seq.push(m);
          prevTok = s.token;
        }
      }
      if (seq.length) groups.push(formatSequence(seq));
    } else {
      // Multi-layer domino / tower (2×2×3..2×2×7, 3×3×2..3×3×8, 4×4×2..5×5×4):
      // Interleave classic cuboid swap algorithms `(V2 H V2 H' V2)` across EVERY horizontal depth
      // with strictly alternating horizontal (90°/180°) and vertical (180°) moves!
      tag = 'cuboid swaps · multi-layer';
      const rounds = Math.min(6, Math.max(3, Math.ceil(ySlices.length * 0.8)));
      const yOrder = shuffle(ySlices);

      for (let r = 0; r < rounds; r++) {
        // Horizontal setup across 1–2 layers + vertical flip
        const h1 = yOrder[r % yOrder.length];
        stepOne({ token: h1.token, amount: pick(QUARTER_OR_HALF) });
        const v1 = pick(sideSlices);
        stepOne({ token: v1.token, amount: 2 });

        // Classic cuboid piece-swap algorithm breaking up corner/edge pairs at depth h2
        const h2 = yOrder[(r + 1) % yOrder.length];
        const v2 = pick(sideSlices.filter((s) => s.axis !== v1.axis).length ? sideSlices.filter((s) => s.axis !== v1.axis) : sideSlices);
        tryDominoSwap(v2, h2);
      }

      // Final alternating H / V mixing pass covering all layers.
      const tailLen = Math.min(18, Math.max(8, slices.length));
      const tailSeq: CuboidMove[] = [];
      let wantHoriz = true;
      for (let k = 0; k < tailLen; k++) {
        const s = wantHoriz ? pick(ySlices) : pick(sideSlices);
        const amount: TurnAmount = wantHoriz && s.quarterAllowed ? pick(QUARTER_OR_HALF) : 2;
        if (st.checkMove(s.token, amount).ok) {
          const m: CuboidMove = { token: s.token, amount };
          st.apply(m, true);
          moves.push(m);
          tailSeq.push(m);
        }
        wantHoriz = !wantHoriz;
      }
      if (tailSeq.length) groups.push(formatSequence(tailSeq));
    }
  }

  // ===========================================================================
  // CLASS 2: SHAPE-SHIFTING TOWERS, MULTI-CAP 3×3×5 MODS & CENTER-SHIFTED iCUBES
  // ===========================================================================
  else if (rule === 'tower') {
    const coreHalf = model.spec.coreHalf!;
    const shiftY = model.spec.shiftY ?? 0;
    const capFaces = model.spec.capFaces;
    const splitStyle = model.spec.splitStyle;
    const capSlicesY = ySlices.filter((s) => Math.abs(s.cut) >= coreHalf);
    const coreSlicesY = ySlices.filter((s) => Math.abs(s.cut) < coreHalf);
    const coreAll = slices.filter((s) => Math.abs(s.cut) < coreHalf);

    // 2A. Multi-Cap 3×3×5 Extensions (L-Cube, T-Cube, Trio, Crossoid/X-Cube, Temple, Cross Cube)
    if (capFaces && capFaces.length > 0) {
      const allCapSlices = slices.filter((s) => Math.abs(s.cut) >= coreHalf);
      const isFullCross = capFaces.length === 6;
      tag = isFullCross ? '6-arm cap & core mix' : 'multi-cap algs · shape-shift';

      const spinUnlockedCaps = (maxSpins = allCapSlices.length) => {
        let spun = 0;
        for (const cap of shuffle(allCapSlices)) {
          if (spun >= maxSpins) break;
          const amt = pick(QUARTER_OR_HALF);
          if (stepOne({ token: cap.token, amount: amt })) spun++;
        }
      };

      if (isFullCross) {
        // 6-Arm Cross Cube: every core turn preserves all 6 caps 9/9, so interleaving core
        // turns and outer cap turns across all 6 arms mixes all 54 cap pieces & 26 core pieces!
        let prevAxis: AxisId | null = null;
        for (let r = 0; r < 14; r++) {
          const corePool = coreAll.filter((s) => s.axis !== prevAxis);
          const c = pick(corePool.length ? corePool : coreAll);
          if (stepOne({ token: c.token, amount: pick(QUARTER_OR_HALF) })) {
            prevAxis = c.axis;
          }
          spinUnlockedCaps(2);
        }
      } else {
        // L-Cube, T-Cube, Trio, Crossoid, Temple (2–5 caps):
        // Phase 1: Interleave cap spins with shape-preserving cap-transfer conjugates
        //          `(core capSpin ... core')` so cap pieces mix freely across all arms while
        //          returning to aligned multi-cap shape between rounds!
        for (let r = 0; r < 6; r++) {
          spinUnlockedCaps();
          let transferred = false;
          for (const c of shuffle(coreAll)) {
            const dir = pick(QUARTERS);
            const inv: TurnAmount = dir === 1 ? -1 : 1;
            const probe = st.clone();
            if (!probe.checkMove(c.token, dir).ok) continue;
            probe.apply({ token: c.token, amount: dir }, false);
            const unlockedAfter = shuffle(
              allCapSlices.filter((cap) => cap.axis !== c.axis && probe.checkMove(cap.token, 1).ok),
            );
            if (unlockedAfter.length > 0) {
              const targetCap = unlockedAfter[0];
              if (
                commit(
                  [
                    { token: c.token, amount: dir },
                    { token: targetCap.token, amount: pick(QUARTER_OR_HALF) },
                    { token: c.token, amount: inv },
                  ],
                  true,
                  (after) => after.isCuboidShape(),
                )
              ) {
                transferred = true;
                break;
              }
            }
          }
          // Fallback for T-Cube / single-axis pairs: classic 180° cap-transfer `(c2 cap c2 cap' c2)`
          if (!transferred) {
            const c = pick(coreAll);
            const cap = pick(allCapSlices.filter((s) => s.axis !== c.axis));
            if (cap) tryDominoSwap(c, cap);
          }
        }
        spinUnlockedCaps();
        // Phase 2: Shape-shifting finale mixing core and caps into genuine asymmetric distortion!
        shapeShiftFinale(14, slices, false);
      }

      return {
        moves,
        text: groups.filter(Boolean).join(' '),
        tag,
      };
    }

    if (shiftY !== 0) {
      // Center-shifted iCube (2×2×3 Shift, 2×2×5 Shift, 2×2×6 II, 2×2×7 Shift, 3×3×4 iCube,
      // 3×3×5 II, 3×3×6 II, 3×3×10 I & II, 4×4×5 CrazyBad):
      //
      // Why opposite-column flips `(R2 D2 L2 D2 R2)` are insufficient:
      //   They only apply a rigid 180° rotation (`(x,z)->(-x,-z)`) to the outer strips — leaving all 4
      //   cap corners cyclic, all 4×4 cap edge-pairs intact, inner 2×2 centers trapped in D4, and 2×2×3
      //   Shift caps 100% solved!
      //
      // Authentic Phase 1 (full-orbit cuboid-preserving cap mixing):
      //   Interleave independent cap turns (`U`, `2U`, `D`) and core Y turns with:
      //     1. Universal 7-move Cap J-Swap `(A2 bot A2 bot2 B2 bot A2)` across all 8 orientations:
      //          swaps 2 adjacent cap corners + adjacent edge strips on EVERY top cap layer (and on the
      //          bottom cap layer `D` when present) while returning 100% flush cuboid shape (`U`/`2U`/`D` free!).
      //     2. On 4×4 cores (`4×4×5 CrazyBad`), inner-slice Wing-Splitter & 2-Center Swap
      //          `(2A2 A2 bot 2A2 A2 bot2 2B2 B2 bot 2A2 A2)` across all 8 orientations:
      //          splits all 4/4 wing-edge pairs AND swaps 2 adjacent inner cap centers (full S4!).
      //     3. Pure 9-move 3-Corner Cycle Aa-perm `(A B' A C2 A' B A C2 A2)` (only outer side turns):
      //          decouples corner permutation from edge/center orbits.
      tag = splitStyle === 'rotated-mid-3' ? 'cap-swap · mid-unlock · shift' : 'cap-swap algs · shape-shift';
      const botCore =
        coreSlicesY
          .filter((s) => s.side === -1)
          .sort((a, b) => a.cut - b.cut)[0] ?? coreSlicesY[coreSlicesY.length - 1];

      const outerSides = {
        R: st.catalog.byToken.get('R'),
        F: st.catalog.byToken.get('F'),
        L: st.catalog.byToken.get('L'),
        B: st.catalog.byToken.get('B'),
      };
      const innerSides = {
        R: st.catalog.byToken.get('2R'),
        F: st.catalog.byToken.get('2F'),
        L: st.catalog.byToken.get('2L'),
        B: st.catalog.byToken.get('2B'),
      };
      const hasInner4 = Boolean(innerSides.R && innerSides.F && innerSides.L && innerSides.B);

      const jSwapConfigs: readonly [keyof typeof outerSides, keyof typeof outerSides, 1 | -1][] = [
        ['R', 'F', 1],
        ['F', 'L', 1],
        ['L', 'B', 1],
        ['B', 'R', 1],
        ['R', 'B', -1],
        ['F', 'R', -1],
        ['L', 'F', -1],
        ['B', 'L', -1],
      ];

      const aaConfigs: readonly [keyof typeof outerSides, keyof typeof outerSides, keyof typeof outerSides][] = [
        ['R', 'B', 'F'],
        ['F', 'R', 'L'],
        ['L', 'F', 'B'],
        ['B', 'L', 'R'],
      ];

      const tryOuterJSwap = (idx: number): boolean => {
        if (!botCore) return false;
        const [ka, kb, dir] = jSwapConfigs[idx % jSwapConfigs.length];
        const a = outerSides[ka];
        const b = outerSides[kb];
        if (!a || !b) return false;
        const seq: CuboidMove[] = [
          { token: a.token, amount: 2 },
          { token: botCore.token, amount: dir },
          { token: a.token, amount: 2 },
          { token: botCore.token, amount: 2 },
          { token: b.token, amount: 2 },
          { token: botCore.token, amount: dir },
          { token: a.token, amount: 2 },
        ];
        return commit(seq, true, (after) => after.isCuboidShape());
      };

      /** On 4×4 cores where `2R` is wide (`x >= 0`), the pure inner slice 180° turn is `2R2 R2`. */
      const tryInnerWingCenterSwap = (idx: number): boolean => {
        if (!botCore || !hasInner4) return false;
        const [ka, kb, dir] = jSwapConfigs[idx % jSwapConfigs.length];
        const aOut = outerSides[ka]!;
        const aIn = innerSides[ka]!;
        const bOut = outerSides[kb]!;
        const bIn = innerSides[kb]!;
        const seq: CuboidMove[] = [
          { token: aIn.token, amount: 2 },
          { token: aOut.token, amount: 2 },
          { token: botCore.token, amount: dir },
          { token: aIn.token, amount: 2 },
          { token: aOut.token, amount: 2 },
          { token: botCore.token, amount: 2 },
          { token: bIn.token, amount: 2 },
          { token: bOut.token, amount: 2 },
          { token: botCore.token, amount: dir },
          { token: aIn.token, amount: 2 },
          { token: aOut.token, amount: 2 },
        ];
        return commit(seq, true, (after) => after.isCuboidShape());
      };

      const tryCorner3Cycle = (idx: number): boolean => {
        const [ka, kb, kc] = aaConfigs[idx % aaConfigs.length];
        const a = outerSides[ka];
        const b = outerSides[kb];
        const c = outerSides[kc];
        if (!a || !b || !c) return false;
        const seq: CuboidMove[] = [
          { token: a.token, amount: 1 },
          { token: b.token, amount: -1 },
          { token: a.token, amount: 1 },
          { token: c.token, amount: 2 },
          { token: a.token, amount: -1 },
          { token: b.token, amount: 1 },
          { token: a.token, amount: 1 },
          { token: c.token, amount: 2 },
          { token: a.token, amount: 2 },
        ];
        return commit(seq, true, (after) => after.isCuboidShape());
      };

      const spinAllCaps = () => {
        for (const cap of shuffle(capSlicesY)) {
          stepOne({ token: cap.token, amount: pick(QUARTER_OR_HALF) });
        }
        // On high-order shifted 3×3×10 I & II (`coreHalf = 9`), also spin inner thin Y slices!
        if (coreHalf > 4 && coreSlicesY.length > 2) {
          for (const inner of shuffle(coreSlicesY).slice(0, 3)) {
            stepOne({ token: inner.token, amount: pick(QUARTER_OR_HALF) });
          }
        }
      };

      const rounds = hasInner4 ? 3 : Math.min(5, Math.max(4, capSlicesY.length + 2));
      let prevJ = -1;
      let prevIn = -1;

      for (let r = 0; r < rounds; r++) {
        spinAllCaps();

        let ji = Math.floor(rng() * jSwapConfigs.length);
        if (ji === prevJ) ji = (ji + 1) % jSwapConfigs.length;
        prevJ = ji;
        tryOuterJSwap(ji);

        if (hasInner4) {
          spinAllCaps();
          let ii = Math.floor(rng() * jSwapConfigs.length);
          if (ii === prevIn) ii = (ii + 1) % jSwapConfigs.length;
          prevIn = ii;
          tryInnerWingCenterSwap(ii);
        }

        // On shifted WitEden 3×3×10 II (`rotated-mid-3`), extract the Z-split equatorial edges into
        // +Y via the 9-move edge-3-cycle `(R' coreU' R' coreU' R' coreU R coreU R)`, slice them on
        // an unlocked inner thin Y layer (`2U`/`3U`), and invert back to flush cuboid shape!
        if (splitStyle === 'rotated-mid-3') {
          const coreU = coreSlicesY.find((s) => s.cut === 3);
          const thinU = coreSlicesY.filter((s) => s.side === 1 && s.cut > 3 && s.cut < coreHalf);
          if (coreU && thinU.length > 0) {
            const sideTok = r % 2 === 0 ? 'R' : 'L';
            const sliceTok = pick(thinU).token;
            commit(
              [
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
                { token: sliceTok, amount: pick(QUARTER_OR_HALF) },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: 1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
              ],
              true,
              (after) => after.isCuboidShape(),
            );
          }
        }

        if (coreSlicesY.length > 0) {
          stepOne({ token: pick(coreSlicesY).token, amount: pick(QUARTER_OR_HALF) });
        }
      }

      // Decouple corner permutation from edges/inner-centers with a pure 3-corner cycle + final cap spins!
      spinAllCaps();
      tryCorner3Cycle(Math.floor(rng() * aaConfigs.length));
      spinAllCaps();
    } else {
      const { X, Z } = model.spec.widths;
      const eqXZ = X.length === Z.length && X.every((v, i) => v === Z[i]);
      const hasExtendedWidth =
        model.spec.widths.X.some((w) => w > 1) ||
        model.spec.widths.Y.some((w) => w > 1) ||
        model.spec.widths.Z.some((w) => w > 1);

      if (hasExtendedWidth && !eqXZ) {
        // Unequal Extended/Bandaged Tower (Calvin's Flat 2×4×6: [1,1,1,1] × [1⁶] × [2,2] on TomZ 4×4×6 core):
        // Authentic 3-stage scramble (Kevin Sadler / PuzzleMad method):
        //   Stage 1: Pure 180° cuboid-preserving mix across ALL slices (every outer R/L & inner 2R/2L
        //            & F/B & Y layer is unbandaged while aligned!).
        //   Stage 2: 90° Y-axis turns interleaved with perpendicular 180° center-cut swaps (2R2/2L2/F2/B2)
        //            and realigning 90° Y turns + outer R2/L2 swaps, mixing 2×1 bricks across both X and Z!
        //   Stage 3: Full 3-axis shape-shifting & straddle-bandaging finale.
        tag = '180° · 90° Y-swap · shape-shift';
        const pure180: CuboidMove[] = [];
        let prevTok = '';
        let prevAxis: AxisId | null = null;
        for (let k = 0; k < 14; k++) {
          const cands = slices.filter((s) => s.token !== prevTok && st.checkMove(s.token, 2).ok);
          const diffAxis = cands.filter((s) => s.axis !== prevAxis);
          const pool = diffAxis.length > 0 ? diffAxis : cands;
          if (pool.length === 0) break;
          const chosen = pick(pool);
          const m: CuboidMove = { token: chosen.token, amount: 2 };
          st.apply(m, true);
          moves.push(m);
          pure180.push(m);
          prevTok = chosen.token;
          prevAxis = chosen.axis;
        }
        if (pure180.length > 0) groups.push(formatSequence(pure180));

        // Stage 2: 90° Y-axis turns paired with perpendicular unstraddled 180° slices (cut === 0: 2R, 2L, F, B).
        const midSideSlices = sideSlices.filter((s) => s.cut === 0);
        const yOrder = shuffle(ySlices);
        for (let r = 0; r < 5; r++) {
          const ySl = yOrder[r % yOrder.length];
          const mid = pick(midSideSlices.length ? midSideSlices : sideSlices);
          const dir = pick(QUARTERS);
          const inv: TurnAmount = dir === 1 ? -1 : 1;
          // Classic cuboid swap on the unstraddled cut=0 plane: (mid2 ySl mid2 ySl' mid2)
          commit(
            [
              { token: mid.token, amount: 2 },
              { token: ySl.token, amount: dir },
              { token: mid.token, amount: 2 },
              { token: ySl.token, amount: inv },
              { token: mid.token, amount: 2 },
            ],
            true,
          );
          // Re-mix with an unlocked 180° side turn (e.g. R2/L2/F2/B2) and Y 180° turn!
          const legal180 = sideSlices.filter((s) => s.axis !== mid.axis && st.checkMove(s.token, 2).ok);
          if (legal180.length > 0) stepOne({ token: pick(legal180).token, amount: 2 });
          stepOne({ token: pick(ySlices).token, amount: 2 });
        }

        // Stage 3: Full 3-axis shape-shifting & straddle bandaging (start with a 90° Y turn + 90° core turn!).
        stepOne({ token: pick(capSlicesY.length ? capSlicesY : ySlices).token, amount: pick(QUARTERS) });
        shapeShiftFinale(14, coreAll, false);
        return {
          moves,
          text: groups.filter(Boolean).join(' '),
          tag,
        };
      }

      // Symmetric Tower (2×2×4, 2×2×6, 3×3×5, 3×3×7, 3×3×9, 4×4×6, and WitEden 3×3×11..17 I & II):
      // Phase 1: Thoroughly mix ALL cap layers & thin core layers in cuboid shape with V2 flips and
      // classic cuboid cap-swap algorithms `(V2 C V2 C' V2)` so every stacked layer separates!
      tag = splitStyle === 'rotated-mid-3' ? 'cap-swap · mid-unlock · shift' : 'cap-swap algs · shape-shift';
      const rounds = Math.min(10, Math.max(6, capSlicesY.length + 2));
      const capOrder = shuffle(capSlicesY);
      const yMixOrder = shuffle(ySlices);
      for (let r = 0; r < rounds; r++) {
        // Turn 1–2 cap layers + optional inner thin layer
        const c1 = capOrder.length > 0 ? capOrder[r % capOrder.length] : yMixOrder[r % yMixOrder.length];
        stepOne({ token: c1.token, amount: pick(QUARTER_OR_HALF) });
        if (capOrder.length > 1) {
          const c2 = capOrder[(r + 1) % capOrder.length];
          if (c2.token !== c1.token) stepOne({ token: c2.token, amount: pick(QUARTER_OR_HALF) });
        }
        const cInner = yMixOrder[(r * 2 + 1) % yMixOrder.length];
        if (cInner.token !== c1.token) stepOne({ token: cInner.token, amount: pick(QUARTER_OR_HALF) });
        // Classic cuboid swap at cap depth c1
        const v = pick(sideSlices);
        tryDominoSwap(v, r % 2 === 0 ? c1 : cInner);

        // On WitEden 3×3×11..17 II (`rotated-mid-3`), extract the Z-split equatorial edges into +Y via
        // `(R' coreU' R' coreU' R' coreU R coreU R)`, slice them on an unlocked inner thin Y layer,
        // and invert back to flush cuboid shape so caps stay unlocked!
        if (splitStyle === 'rotated-mid-3') {
          const coreU = coreSlicesY.find((s) => s.cut === 3);
          const thinU = coreSlicesY.filter((s) => s.side === 1 && s.cut > 3 && s.cut < coreHalf);
          if (coreU && thinU.length > 0) {
            const sideTok = r % 2 === 0 ? 'R' : 'L';
            const sliceTok = pick(thinU).token;
            commit(
              [
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
                { token: sliceTok, amount: pick(QUARTER_OR_HALF) },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: -1 },
                { token: coreU.token, amount: -1 },
                { token: sideTok, amount: 1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
                { token: coreU.token, amount: 1 },
                { token: sideTok, amount: 1 },
              ],
              true,
              (after) => after.isCuboidShape(),
            );
          }
        }

        // Core horizontal + perpendicular 180° flip to mix core and caps
        if (coreSlicesY.length > 0) {
          stepOne({ token: pick(coreSlicesY).token, amount: pick(QUARTER_OR_HALF) });
        }
        const vPerp = sideSlices.filter((s) => s.axis !== v.axis);
        stepOne({ token: pick(vPerp.length ? vPerp : sideSlices).token, amount: 2 });
      }
    }

    // Phase 2: Full core shape-shifting walk scattering caps across all 6 faces.
    shapeShiftFinale(18, coreAll, false);
  }

  // ===========================================================================
  // CLASS 3: EXTENDED, CAMOUFLAGE, SPLIT-CENTER & ROADBLOCK CUBOIDS
  // ===========================================================================
  else if (rule === 'extended') {
    const splitStyle = model.spec.splitStyle;
    tag =
      splitStyle === 'split-centers-9'
        ? 'split-center · orbit-exchange'
        : splitStyle === 'roadblock-v1' || splitStyle === 'roadblock-v2'
          ? 'roadblock unlock · orbit-exchange'
          : 'orbit-exchange algs · shape-shift';
    const pairs = symmetricPairs(st);
    const isCubic =
      model.bounds[1] - model.bounds[0] === model.bounds[3] - model.bounds[2] &&
      model.bounds[3] - model.bounds[2] === model.bounds[5] - model.bounds[4];

    // Special Phase 1A for WitEden 3×3×9 II (`split-centers-9`):
    // Run BEFORE any 90° U/D turns can misalign the split centers: `F B'` aligns F/B's 9 thin layers
    // with the x = ±1 center splits, unlocking `2R2`/`2L2` so the 3 white U and 3 yellow D center strips
    // genuinely separate and interchange!
    if (splitStyle === 'split-centers-9') {
      commit(
        [
          { token: 'F', amount: 1 },
          { token: 'B', amount: -1 },
          { token: '2R', amount: 2 },
          { token: 'F', amount: -1 },
          { token: 'B', amount: 1 },
        ],
        true,
      );
      stepOne({ token: 'U', amount: 2 });
      stepOne({ token: 'D', amount: 2 });
      commit(
        [
          { token: 'F', amount: 1 },
          { token: 'B', amount: -1 },
          { token: '2L', amount: 2 },
          { token: 'F', amount: -1 },
          { token: 'B', amount: 1 },
        ],
        true,
      );
    }

    // Special Phase 1B for Roadblock V1 (U initially roadblocked; D free):
    // Mix D/2D first, then flip all 4 split D edges to +Y via (R2 L2 F2 B2) so U/2U unlock and mix too!
    if (splitStyle === 'roadblock-v1') {
      const dThin = ySlices.filter((s) => s.side === -1 && Math.abs(s.cut) > (model.bounds[1] - model.bounds[0]) / 6);
      const uThin = ySlices.filter((s) => s.side === 1 && Math.abs(s.cut) > (model.bounds[1] - model.bounds[0]) / 6);
      for (const ds of shuffle(dThin)) stepOne({ token: ds.token, amount: pick(QUARTER_OR_HALF) });
      commit(
        [
          { token: 'R', amount: 2 },
          { token: 'L', amount: 2 },
          { token: 'F', amount: 2 },
          { token: 'B', amount: 2 },
        ],
        true,
      );
      for (const us of shuffle(uThin)) stepOne({ token: us.token, amount: pick(QUARTER_OR_HALF) });
      // Mix fused + split edges across both U and D via individual 180° side flips + thin-layer spins!
      for (let r = 0; r < 3; r++) {
        stepOne({ token: pick(sideSlices).token, amount: 2 });
        const freeY = shuffle(ySlices.filter((s) => st.checkMove(s.token, 1).ok));
        if (freeY.length > 0) stepOne({ token: freeY[0].token, amount: pick(QUARTER_OR_HALF) });
      }
    }

    // Phase 1: Initial full-depth cuboid-preserving scramble across ALL unlocked slices.
    cuboidPreservingWalk(Math.min(14, Math.max(10, slices.length + 2)));

    // Special Phase 2B for Roadblock V2 (`roadblock-v2`):
    // Extract the C4-pinwheel split equatorial edges up into +Y aligned with U/D thin cuts via the
    // 9-move pure edge 3-cycle `(S' coreU' S' coreU' S' coreU S coreU S)` on R/L/F/B, then slice them apart!
    if (splitStyle === 'roadblock-v2') {
      const midM = (model.bounds[1] - model.bounds[0]) / 6;
      const coreU = ySlices.find((s) => s.cut === midM);
      const thinU = ySlices.filter((s) => s.side === 1 && s.cut > midM);
      if (coreU) {
        for (const sideTok of shuffle(['R', 'L', 'F', 'B'] as const)) {
          commit(
            [
              { token: sideTok, amount: -1 },
              { token: coreU.token, amount: -1 },
              { token: sideTok, amount: -1 },
              { token: coreU.token, amount: -1 },
              { token: sideTok, amount: -1 },
              { token: coreU.token, amount: 1 },
              { token: sideTok, amount: 1 },
              { token: coreU.token, amount: 1 },
              { token: sideTok, amount: 1 },
            ],
            true,
          );
          for (const tu of shuffle(thinU)) stepOne({ token: tu.token, amount: pick(QUARTER_OR_HALF) });
        }
      }
    }

    // Phase 2: Interleaved Axis-Crossing Orbit-Exchange Algorithms `(A B_opp' M2 A' B_opp)` across
    // ALL 3 axes, snapping back into unbandaged cuboid shape after each block so every thin slice
    // unlocks and gets deeply scrambled!
    const exchangeRounds = isCubic ? 5 : 6;
    const shuffledPairs = shuffle(pairs);

    for (let r = 0; r < exchangeRounds; r++) {
      if (shuffledPairs.length > 0) {
        const pair = shuffledPairs[r % shuffledPairs.length];
        const perpCandidates = shuffle(slices.filter((s) => s.axis !== pair.axis));
        let didExchange = false;
        for (const perp of perpCandidates) {
          if (tryOrbitExchange(pair, perp)) {
            didExchange = true;
            break;
          }
        }
        if (!didExchange && isCubic && sideSlices.length > 0 && ySlices.length > 0) {
          const v = pick(sideSlices);
          const h = pick(ySlices);
          tryDominoSwap(v, h);
        }
      }

      // Immediately mix the unlocked outer & thin layers while back in cuboid/cube shape!
      cuboidPreservingWalk(isCubic ? 3 : 4);
    }

    // Phase 3: Kick off real 3-axis shape-shifting & straddle bandaging from an outer cut!
    const finaleSteps = (model.spec.shiftY ?? 0) !== 0 ? 18 : isCubic ? 8 : 12;
    shapeShiftFinale(finaleSteps, slices, true);
  }

  // ===========================================================================
  // CLASS 4: ASYMMETRIC SHAPE-SHIFTING BRICKS & SUPER FLOPPY
  // ===========================================================================
  else {
    if (ySlices.length === 0) {
      // 1×3×3 Super Floppy: flat 180° scramble first, then 90° 3D shape-shifting!
      tag = 'flat mix · 90° shape-shift';
      cuboidPreservingWalk(8);
      shapeShiftFinale(14, slices, true);
    } else {
      // 2×3×4, 3×4×5, 4×5×6, 2×4×6, 5×5×3:
      // Phase 1: Mix every slice depth in cuboid shape!
      tag = 'orbit-exchange · shape-shift';
      cuboidPreservingWalk(Math.min(12, Math.max(8, slices.length)));

      // Phase 2: Symmetric orbit-exchange conjugates `(A B_opp' M2 A' B_opp)` on 90°-capable pairs
      // (returns to cuboid shape between rounds so outer caps like F/B on 2×4×6 unlock again!).
      const qPairs = shuffle(symmetricPairs(st).filter((p) => p.pos.quarterAllowed));
      const rounds = Math.min(5, Math.max(3, qPairs.length + 1));
      for (let r = 0; r < rounds; r++) {
        if (qPairs.length > 0) {
          const pair = qPairs[r % qPairs.length];
          const perpCands = shuffle(slices.filter((s) => s.axis !== pair.axis));
          for (const perp of perpCands) {
            if (tryOrbitExchange(pair, perp)) break;
          }
        }
        cuboidPreservingWalk(3);
      }

      // Phase 3: Shape-shifting finale leaving genuine brick distortion & bandaging!
      shapeShiftFinale(14, slices, true);
    }
  }

  // Final safety: never return a solved state (even on tiny 4-piece 2×2×1).
  if (st.isSolved()) {
    for (const s of slices) {
      const amt: TurnAmount = s.quarterAllowed ? 1 : 2;
      if (stepOne({ token: s.token, amount: amt }) && !st.isSolved()) break;
    }
  }

  return {
    moves,
    text: groups.filter(Boolean).join(' '),
    tag,
  };
}

/** Convenience wrapper returning just the move array. */
export function generateScramble(model: CuboidModel, rng: () => number): CuboidMove[] {
  return generateDetailedScramble(model, rng).moves;
}
