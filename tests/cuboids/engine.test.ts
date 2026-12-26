import { describe, expect, it } from 'vitest';
import { CUBOID_CATALOG, CUBOID_FAMILIES, DEFAULT_CUBOID_ID, getCuboidSpec } from '../../src/cuboids/catalog';
import { CUBE_GROUP } from '../../src/cuboids/geometry';
import { buildCuboidModel } from '../../src/cuboids/model';
import { formatSequence, invertMove, parseAlgorithm, validateAlgorithm } from '../../src/cuboids/notation';
import { generateDetailedScramble, generateScramble } from '../../src/cuboids/scramble';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

describe('cuboids catalog & universal engine invariants', () => {
  it('defines 108 puzzles, the 20 cubes from 2×2×2 to 21×21×21 and 88 cuboids of 9 families (no impossible non-EXT 3×5×7)', () => {
    expect(CUBOID_CATALOG.length).toBe(108);
    expect(CUBOID_CATALOG.filter((c) => c.family === 'cubes').length).toBe(20);
    expect(new Set(CUBOID_CATALOG.map((c) => c.id)).size).toBe(CUBOID_CATALOG.length);
    expect(CUBOID_CATALOG.find((c) => c.id === '3x5x7')).toBeUndefined();
    expect(DEFAULT_CUBOID_ID).toBe('3x5x7-extended');
    for (const fam of CUBOID_FAMILIES) {
      expect(CUBOID_CATALOG.filter((c) => c.family === fam.id).length, fam.id).toBeGreaterThan(0);
    }
    expect(CUBE_GROUP.mats.length).toBe(24);
  });

  it('satisfies exact geometry, move orders, zero overlaps, example algs, and invertible algorithmic scrambles across ALL puzzles up to 9×9×9 (bigCubes.test.ts has the larger cubes)', () => {
    for (const spec of CUBOID_CATALOG.filter((c) => !c.shape)) {
      const model = buildCuboidModel(spec);
      const st = CuboidState.solved(model);

      // 1. Exact exterior sticker count across standard grids, multi-cap extensions, and split/roadblock styles.
      let expectedStickers: number;
      if (spec.capFaces && spec.capFaces.length > 0) {
        expectedStickers = 54 + 12 * spec.capFaces.length;
      } else {
        const nx = spec.widths.X.length;
        const ny = spec.widths.Y.length;
        const nz = spec.widths.Z.length;
        const base = 2 * (nx * ny + ny * nz + nx * nz);
        const midM = (model.bounds[1] - model.bounds[0]) / 6;
        if (spec.splitStyle === 'split-centers-9') expectedStickers = base + 4;
        else if (spec.splitStyle === 'rotated-mid-3') expectedStickers = base + 8;
        else if (spec.splitStyle === 'roadblock-v1') expectedStickers = base - 4 * (midM - 1);
        else if (spec.splitStyle === 'roadblock-v2') expectedStickers = base + 4 * (midM - 1);
        else expectedStickers = base;
      }
      // Cells the circles cut in two: the four edges and four corners of the nine a circle goes through (2×2×4: all four).
      const circles = Object.keys(spec.circles?.faces ?? {}).length;
      expectedStickers += circles * (spec.circles?.style === 'stem' ? 4 : 8);
      expect(model.totalStickers, `${spec.id} stickers`).toBe(expectedStickers);
      expect(st.isSolved(), `${spec.id} solved`).toBe(true);
      expect(st.hasOverlaps(), `${spec.id} solved overlaps`).toBe(false);

      // 2. Every initially unlocked primary slice has exact order 4 (if 90°-capable) or 2 (if 180°-only)
      //    and rejects 90° when 180°-only.
      expect(st.catalog.primary.length, `${spec.id} slices`).toBeGreaterThan(0);
      for (const sl of st.catalog.primary) {
        const s = CuboidState.solved(model);
        if (sl.quarterAllowed) {
          if (!s.checkMove(sl.token, 1).ok) continue; // initially roadblocked / split-center cut
          for (let k = 0; k < 4; k++) {
            s.apply({ token: sl.token, amount: 1 }, true);
            expect(s.hasOverlaps(), `${spec.id} ${sl.token}^${k + 1} overlaps`).toBe(false);
          }
          expect(s.isSolved(), `${spec.id} ${sl.token}^4`).toBe(true);
        } else {
          expect(s.checkMove(sl.token, 1).ok, `${spec.id} ${sl.token} rejects 90°`).toBe(false);
          if (!s.checkMove(sl.token, 2).ok) continue;
          s.apply({ token: sl.token, amount: 2 }, true);
          expect(s.hasOverlaps(), `${spec.id} ${sl.token}2 overlaps`).toBe(false);
          s.apply({ token: sl.token, amount: 2 }, true);
          expect(s.isSolved(), `${spec.id} (${sl.token}2)^2`).toBe(true);
        }
      }

      // 3. Example algorithm parses, validates cleanly, and leaves zero overlaps.
      if (spec.exampleAlg) {
        const parsed = parseAlgorithm(spec.exampleAlg, st.catalog);
        expect(parsed.ok, `${spec.id} parse '${spec.exampleAlg}'`).toBe(true);
        if (parsed.ok) {
          const valid = validateAlgorithm(st, parsed.moves);
          expect(valid.ok, `${spec.id} validate '${spec.exampleAlg}'`).toBe(true);
          const s = CuboidState.solved(model).applyAll(parsed.moves, true);
          expect(s.hasOverlaps(), `${spec.id} exampleAlg overlaps`).toBe(false);
        }
      }

      // 4. Seeded algorithmic scramble is 100% legal, collision-free at every step, parses cleanly from its
      //    formatted grouped text, moves off solved, and exact inverse solves it.
      const detailed = generateDetailedScramble(model, mulberry32(42 + spec.id.length * 13));
      const moves = detailed.moves;
      expect(moves.length, `${spec.id} scramble len`).toBeGreaterThan(0);
      const reparsed = parseAlgorithm(detailed.text, st.catalog);
      expect(reparsed.ok, `${spec.id} scramble text parse`).toBe(true);
      if (reparsed.ok) expect(reparsed.moves.length, `${spec.id} scramble text len`).toBe(moves.length);

      const scr = CuboidState.solved(model);
      for (const m of moves) {
        scr.apply(m, true);
        expect(scr.hasOverlaps(), `${spec.id} mid-scramble overlaps`).toBe(false);
      }
      expect(scr.isSolved(), `${spec.id} scrambled not solved`).toBe(false);
      const isShapeInvariant =
        spec.rule === 'domino' ||
        spec.id.endsWith('-cubic') ||
        // Three equal layers, or a round cut in a puzzle as wide as its core: no turn changes the outline.
        ['3x3x3-super', '3x3x4-super', '3x3x4-super-01'].includes(spec.id) ||
        spec.id === '3x3x9-ii' ||
        spec.id.includes('-roadblock-') ||
        spec.capFaces?.length === 6;
      if (!isShapeInvariant) {
        expect(scr.isCuboidShape(), `${spec.id} should end shape-shifted`).toBe(false);
      }

      const inv = moves.slice().reverse().map(invertMove);
      scr.applyAll(inv, true);
      expect(scr.isSolved(), `${spec.id} inverse solves`).toBe(true);
      expect(scr.hasOverlaps(), `${spec.id} post-inverse overlaps`).toBe(false);
    }
  });
});

describe('algorithmic cuboid scrambling depth (orbit & outer-layer mixing)', () => {
  it('turns every face of a cube by 90° as well as 180°', () => {
    for (const spec of CUBOID_CATALOG.filter((c) => c.family === 'cubes')) {
      const { moves } = generateDetailedScramble(buildCuboidModel(spec), mulberry32(7));
      for (const axis of ['RL', 'FB', 'UD']) {
        const turns = moves.filter((m) => axis.includes(m.token.slice(-1)));
        expect(turns.some((m) => m.amount !== 2), `${spec.id} ${axis}`).toBe(true);
      }
    }
  });

  it('scrambles Extended 3×5×7 across outer Z, outer X, and inner slices via orbit-exchange algorithms before shape-shifting', () => {
    const model = buildCuboidModel(getCuboidSpec('3x5x7-extended'));
    const res = generateDetailedScramble(model, mulberry32(2026));
    const used = new Set(res.moves.map((m) => m.token));
    // Must turn outer 7-axis slices (F/2F/2B/B) AND outer 5-axis slices (R/L) — impossible with naive random walk!
    expect(['F', '2F', '2B', 'B'].filter((t) => used.has(t)).length).toBeGreaterThanOrEqual(3);
    expect(['R', 'L'].some((t) => used.has(t))).toBe(true);
    expect(res.text).toContain('('); // grouped algorithmic orbit-exchange blocks
    const end = CuboidState.solved(model).applyAll(res.moves, true);
    expect(end.isCuboidShape()).toBe(false);
    expect(end.hasOverlaps()).toBe(false);
  });

  it('scrambles Cubic 3×3×9 thin Y layers thoroughly before bandaging them', () => {
    const model = buildCuboidModel(getCuboidSpec('3x3x9-cubic'));
    const res = generateDetailedScramble(model, mulberry32(99));
    const used = new Set(res.moves.map((m) => m.token));
    // Thin Y layers (U, 2U, 4U, 4D, 2D, D) must be actively scrambled, not just 3U/3D!
    expect(['U', '2U', '4U', '4D', '2D', 'D'].filter((t) => used.has(t)).length).toBeGreaterThanOrEqual(4);
    expect(['R', 'L', 'F', 'B'].some((t) => used.has(t))).toBe(true);
  });

  it('uses full-orbit cap-swap algorithms (J-swap, Aa-perm, inner wing/center swap) on Center-Shifted iCubes & Towers', () => {
    for (const id of ['4x4x5-crazybad', '3x3x5-shifted', '3x3x6-shifted', '3x3x4-icube', '2x2x3-shifted', '2x2x5-shifted', '3x3x9']) {
      const model = buildCuboidModel(getCuboidSpec(id));
      const res = generateDetailedScramble(model, mulberry32(123));
      const uCount = res.moves.filter((m) => m.token === 'U').length;
      expect(uCount, `${id} turns U cap multiple times`).toBeGreaterThanOrEqual(3);
      if (id === '3x3x5-shifted' || id === '3x3x6-shifted' || id === '2x2x5-shifted' || id === '3x3x9') {
        expect(res.moves.filter((m) => m.token === '2U').length, `${id} turns 2U cap`).toBeGreaterThanOrEqual(2);
      }
      const end = CuboidState.solved(model).applyAll(res.moves, true);
      expect(end.isCuboidShape(), `${id} ends shape-shifted`).toBe(false);
    }

    // Verify 2×2×3 Asymmetric (Shifted) genuinely permutes cap corners out of solved cyclic order
    // (previously `(R2 D2 L2 D2 R2)` acted as U2 and left all 4 caps glued to their hosts!).
    {
      const model = buildCuboidModel(getCuboidSpec('2x2x3-shifted'));
      let sawDetached = false;
      for (let seed = 1; seed <= 10; seed++) {
        const res = generateDetailedScramble(model, mulberry32(seed));
        const st = CuboidState.solved(model).applyAll(res.moves, true);
        const caps = model.pieces.filter((p) => p.homeBox[3] > 2);
        let glued = 0;
        for (const c of caps) {
          const hx = (c.homeBox[0] + c.homeBox[1]) / 2;
          const hz = (c.homeBox[4] + c.homeBox[5]) / 2;
          const host = model.pieces.find(
            (p) => (p.homeBox[0] + p.homeBox[1]) / 2 === hx && (p.homeBox[2] + p.homeBox[3]) / 2 === 1 && (p.homeBox[4] + p.homeBox[5]) / 2 === hz,
          )!;
          const bc = st.boxes[c.id];
          const bh = st.boxes[host.id];
          const dist =
            Math.abs((bc[0] + bc[1]) / 2 - (bh[0] + bh[1]) / 2) +
            Math.abs((bc[2] + bc[3]) / 2 - (bh[2] + bh[3]) / 2) +
            Math.abs((bc[4] + bc[5]) / 2 - (bh[4] + bh[5]) / 2);
          if (dist === 2) glued++;
        }
        if (glued < 4) sawDetached = true;
      }
      expect(sawDetached).toBe(true);
    }

    // Verify the 7-move universal Cap J-Swap `(R2 D R2 D2 F2 D R2)` swaps exactly 2 adjacent cap corners
    // on 2×2×3 Shift while returning 100% flush cuboid shape with U unlocked!
    {
      const model = buildCuboidModel(getCuboidSpec('2x2x3-shifted'));
      const st = CuboidState.solved(model);
      const p = parseAlgorithm('R2 D R2 D2 F2 D R2', st.catalog);
      expect(p.ok).toBe(true);
      if (p.ok) {
        st.applyAll(p.moves, true);
        expect(st.isCuboidShape()).toBe(true);
        expect(st.checkMove('U', 1).ok).toBe(true);
        const movedCaps = model.pieces
          .filter((x) => x.homeBox[3] > 2)
          .filter((c) => st.boxes[c.id][0] !== c.homeBox[0] || st.boxes[c.id][4] !== c.homeBox[4]);
        expect(movedCaps.length).toBe(2);
      }
    }

    // Keep convenience wrapper exercised.
    expect(generateScramble(buildCuboidModel(getCuboidSpec('2x2x3')), mulberry32(7)).length).toBeGreaterThan(8);
  });
});

describe('Extended 3×5×7 (Cube Corners) exact geometry & straddle bandaging', () => {
  const model = buildCuboidModel(getCuboidSpec('3x5x7-extended'));

  it('has 7×9×11 dimensions, 90 exterior pieces, 142 stickers, and 8 exact 3×3×3 cube corners', () => {
    // Doubled bounds: X ∈ [-9,+9] (9), Y ∈ [-7,+7] (7), Z ∈ [-11,+11] (11)
    expect(model.bounds).toEqual([-9, 9, -7, 7, -11, 11]);
    expect(model.pieces.length).toBe(90);
    expect(model.totalStickers).toBe(142);

    const corners = model.pieces.filter((p) => p.stickers.length === 3);
    expect(corners.length).toBe(8);
    for (const c of corners) {
      // Doubled size [6, 6, 6] => exact 3×3×3 cube corners!
      expect(c.size).toEqual([6, 6, 6]);
    }
  });

  it('shape-shifts on R (90°) and dynamically straddle-bandages F, 2F, 2B, B while leaving 3F, 3B, U, D free', () => {
    const st = CuboidState.solved(model);
    st.apply({ token: 'R', amount: 1 }, true);
    expect(st.isCuboidShape()).toBe(false);
    expect(st.hasOverlaps()).toBe(false);

    // Outer Z cuts (±3 and ±5) are straddled by the rotated 3×3×3 corners and thick edges!
    for (const tok of ['F', '2F', '2B', 'B']) {
      const chk = st.checkMove(tok, 1);
      expect(chk.ok, `${tok} should be straddle-bandaged after R`).toBe(false);
      if (!chk.ok) expect(chk.blockers.length).toBeGreaterThan(0);
    }
    // Inner Z cuts (±1) and Y cuts (±1) and all X cuts remain free!
    for (const tok of ['3F', '3B', 'U', 'D', 'R', '2R', '2L', 'L']) {
      expect(st.checkMove(tok, 1).ok, `${tok} should stay free after R`).toBe(true);
    }

    // Applying U then U' then R' restores solved state cleanly.
    st.apply({ token: 'U', amount: 1 }, true);
    expect(st.hasOverlaps()).toBe(false);
    st.apply({ token: 'U', amount: -1 }, true);
    st.apply({ token: 'R', amount: -1 }, true);
    expect(st.isSolved()).toBe(true);
  });
});

describe('family-specific cuboid mechanics', () => {
  it('distinguishes 1×3×3 Floppy (180°-only) from 1×3×3 Super Floppy (90° shape-shifting)', () => {
    const floppy = CuboidState.solved(buildCuboidModel(getCuboidSpec('1x3x3')));
    expect(floppy.checkMove('R', 1).ok).toBe(false);
    floppy.apply({ token: 'R', amount: 2 }, true);
    expect(floppy.isCuboidShape()).toBe(true);

    const superFloppy = CuboidState.solved(buildCuboidModel(getCuboidSpec('1x3x3-super')));
    expect(superFloppy.checkMove('R', 1).ok).toBe(true);
    superFloppy.apply({ token: 'R', amount: 1 }, true);
    expect(superFloppy.isCuboidShape()).toBe(false);
    superFloppy.apply({ token: 'F', amount: 1 }, true);
    expect(superFloppy.hasOverlaps()).toBe(false);
  });

  it('enforces tower & center-shifted cap bandaging (including 3×3×6 II asymmetric R2 cap split)', () => {
    for (const id of ['2x2x4', '3x3x5', '3x3x7', '3x3x9', '4x4x6', '2x2x3-shifted', '3x3x4-icube', '3x3x5-shifted', '4x4x5-crazybad']) {
      const st = CuboidState.solved(buildCuboidModel(getCuboidSpec(id)));
      expect(st.checkMove('U', 1).ok, `${id} U free initially`).toBe(true);
      st.apply({ token: 'R', amount: 1 }, true);
      expect(st.checkMove('U', 1).ok, `${id} U bandaged after R`).toBe(false);
      st.apply({ token: 'R', amount: -1 }, true);
      expect(st.checkMove('U', 1).ok, `${id} U unlocked after R'`).toBe(true);
    }

    // On WitEden 3×3×6 II (1 bottom cap, 2 top caps), R2 leaves [3,5] complete (9/9) so 2U stays FREE,
    // while outer [5,7] only has 6/9 pieces so U becomes BANDAGED!
    const s336 = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x6-shifted')));
    s336.apply({ token: 'R', amount: 2 }, true);
    expect(s336.checkMove('U', 1).ok).toBe(false);
    expect(s336.checkMove('2U', 1).ok).toBe(true);
    expect(s336.checkMove('D', 1).ok).toBe(true);
    s336.apply({ token: '2U', amount: 1 }, true);
    expect(s336.hasOverlaps()).toBe(false);
  });

  it('enforces asymmetric brick mechanics on 2×3×4 and authentic Calvin\'s Flat 2×4×6 (4×4×6 core + [2,2] straddle & cap bandaging)', () => {
    const b234 = CuboidState.solved(buildCuboidModel(getCuboidSpec('2x3x4')));
    expect(b234.checkMove('U', 1).ok).toBe(true);
    expect(b234.checkMove('F', 1).ok).toBe(false);
    b234.apply({ token: 'U', amount: 1 }, true);
    expect(b234.isCuboidShape()).toBe(false);
    expect(b234.checkMove('F', 2).ok).toBe(true);
    b234.apply({ token: 'F', amount: 2 }, true);
    expect(b234.hasOverlaps()).toBe(false);

    // Authentic Calvin's Flat 2×4×6 Black: 4×6×4 overall proportions ([1,1,1,1] × [1⁶] × [2,2]) on TomZ 4×4×6 core.
    const m246 = buildCuboidModel(getCuboidSpec('2x4x6'));
    expect(m246.bounds).toEqual([-4, 4, -6, 6, -4, 4]);
    expect(m246.pieces.length).toBe(48);
    expect(m246.totalStickers).toBe(88);
    expect(m246.coreBox).toBeNull();
    for (const p of m246.pieces) expect(p.size).toEqual([2, 2, 4]); // 1×1×2 rectangular bricks

    const b246 = CuboidState.solved(m246);
    // Turning U 90° rotates the 2×1 cap bricks across x = ±2 -> straddle-bandages R and L while leaving 2R/2L/F/B free!
    b246.apply({ token: 'U', amount: 1 }, true);
    expect(b246.checkMove('R', 1).ok).toBe(false);
    expect(b246.checkMove('L', 1).ok).toBe(false);
    expect(b246.checkMove('2R', 1).ok).toBe(true);
    expect(b246.checkMove('F', 1).ok).toBe(true);

    // Turning 2R 90° swings the rotated cap off-plane and bandages down to the exact 2×2×2 core {3U, 3D, 2R, 2L, F, B}!
    b246.apply({ token: '2R', amount: 1 }, true);
    expect(b246.hasOverlaps()).toBe(false);
    expect(b246.bandagedTokens()).toEqual(['U', '2U', '2D', 'D', 'R', 'L']);
    for (const freeTok of ['3U', '3D', '2R', '2L', 'F', 'B']) {
      expect(b246.checkMove(freeTok, 1).ok, `2x4x6 ${freeTok} free in 2×2×2 state`).toBe(true);
    }

    // Turning F 90° from solved swings half the caps onto ±X and cap-bandages U & D while leaving R/L/2U/2D free!
    const b246F = CuboidState.solved(m246);
    b246F.apply({ token: 'F', amount: 1 }, true);
    expect(b246F.checkMove('U', 1).ok).toBe(false);
    expect(b246F.checkMove('D', 1).ok).toBe(false);
    expect(b246F.checkMove('R', 1).ok).toBe(true);
    expect(b246F.checkMove('2U', 1).ok).toBe(true);
  });

  it('enforces cubic silhouette and straddle bandaging on Cubic 3×3×5, 3×3×7, and 3×3×9', () => {
    for (const [id, span, blocked, free] of [
      ['3x3x5-cubic', 5, 'U', '2U'],
      ['3x3x7-cubic', 7, 'U', '3U'],
      ['3x3x9-cubic', 9, 'U', '3U'],
    ] as const) {
      const m = buildCuboidModel(getCuboidSpec(id));
      expect(m.bounds).toEqual([-span, span, -span, span, -span, span]);
      const st = CuboidState.solved(m);
      st.apply({ token: 'R', amount: 1 }, true);
      expect(st.checkMove(blocked, 1).ok, `${id} ${blocked} bandaged`).toBe(false);
      expect(st.checkMove(free, 1).ok, `${id} ${free} free`).toBe(true);
    }
  });

  it('parses repeated groups, wide aliases, and reports clear errors', () => {
    const model = buildCuboidModel(getCuboidSpec('3x5x7-extended'));
    const st = CuboidState.solved(model);
    const p = parseAlgorithm("(R U R' U')2 Fw 3F'", st.catalog);
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.moves.length).toBe(10);
      expect(formatSequence(p.moves.slice(8))).toBe("2F 3F'");
    }
    expect(parseAlgorithm('9U', st.catalog).ok).toBe(false);
    expect(parseAlgorithm('(R U', st.catalog).ok).toBe(false);
  });

  it('enforces WitEden 3×3×9 II split-center unlocking & center-orientation bandaging', () => {
    const model = buildCuboidModel(getCuboidSpec('3x3x9-ii'));
    const st = CuboidState.solved(model);
    // Initially 2R/2L/2F/2B are straddle-bandaged by the solid 3-wide F/B/R/L centers.
    for (const tok of ['2R', '2L', '2F', '2B']) {
      expect(st.checkMove(tok, 1).ok, `3x3x9-ii ${tok} bandaged initially`).toBe(false);
    }
    // Rotating F and B 90° aligns their 9 thin slices with the x = ±1 split U/D centers -> unlocks 2R & 2L!
    st.applyAll(
      [
        { token: 'F', amount: 1 },
        { token: 'B', amount: -1 },
      ],
      true,
    );
    expect(st.checkMove('2R', 2).ok).toBe(true);
    expect(st.checkMove('2L', 2).ok).toBe(true);
    st.apply({ token: '2R', amount: 2 }, true);
    st.applyAll(
      [
        { token: 'F', amount: -1 },
        { token: 'B', amount: 1 },
      ],
      true,
    );
    expect(st.isSolved()).toBe(false);
    expect(st.hasOverlaps()).toBe(false);

    // Rotating U 90° misaligns the split U center strips so even after F B', 2R & 2L stay bandaged!
    const mis = CuboidState.solved(model);
    mis.applyAll(
      [
        { token: 'U', amount: 1 },
        { token: 'F', amount: 1 },
        { token: 'B', amount: -1 },
      ],
      true,
    );
    expect(mis.checkMove('2R', 2).ok).toBe(false);
    expect(mis.checkMove('2L', 2).ok).toBe(false);
  });

  it('enforces Cube4You Roadblock 3×3×5 & 3×3×7 V1/V2 unlocking and WitEden 3×3×10..17 II rotated-middle bandaging', () => {
    // Roadblock V1: U (and 2U on 3×3×7) roadblocked at solved state while D (and 2D) turn freely!
    for (const [id, blocked, free] of [
      ['3x3x5-roadblock-v1', ['U'], ['D']],
      ['3x3x7-roadblock-v1', ['U', '2U'], ['D', '2D']],
    ] as const) {
      const st = CuboidState.solved(buildCuboidModel(getCuboidSpec(id)));
      for (const b of blocked) expect(st.checkMove(b, 1).ok, `${id} ${b} initially roadblocked`).toBe(false);
      for (const f of free) expect(st.checkMove(f, 1).ok, `${id} ${f} initially free`).toBe(true);
      // Flipping all 4 split D edges to +Y unlocks U/2U and transfers the roadblock to D/2D!
      st.applyAll(
        [
          { token: 'R', amount: 2 },
          { token: 'L', amount: 2 },
          { token: 'F', amount: 2 },
          { token: 'B', amount: 2 },
        ],
        true,
      );
      for (const b of blocked) expect(st.checkMove(b, 1).ok, `${id} ${b} unlocked`).toBe(true);
      for (const f of free) expect(st.checkMove(f, 1).ok, `${id} ${f} now roadblocked`).toBe(false);
    }

    // Roadblock V2: all 12 edges split in C4 pinwheel; the 9-move 3-edge cycle `(R' 2U' R' 2U' R' 2U R 2U R)`
    // extracts the Z-split FR equatorial edge into +Y aligned with Y so U stays 100% unlocked to slice it apart!
    const rb2 = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x5-roadblock-v2')));
    expect(rb2.checkMove('U', 1).ok).toBe(true);
    expect(rb2.checkMove('D', 1).ok).toBe(true);
    const rb2Alg = parseAlgorithm("R' 2U' R' 2U' R' 2U R 2U R", rb2.catalog);
    expect(rb2Alg.ok).toBe(true);
    if (rb2Alg.ok) rb2.applyAll(rb2Alg.moves, true);
    expect(rb2.isCuboidShape()).toBe(true);
    expect(rb2.checkMove('U', 1).ok).toBe(true);
    rb2.apply({ token: 'U', amount: 1 }, true);
    expect(rb2.hasOverlaps()).toBe(false);

    // WitEden 3×3×11 II: `(R' 4U' R' 4U' R' 4U R 4U R)` brings the Z-split equatorial edge onto +Y aligned
    // with thin Y cuts (`2U`, `3U` stay 100% free!), while `F` 90° moves it into +Y straddling `2U`/`3U`!
    const w11 = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x11-ii')));
    const w11Alg = parseAlgorithm("R' 4U' R' 4U' R' 4U R 4U R", w11.catalog);
    expect(w11Alg.ok).toBe(true);
    if (w11Alg.ok) w11.applyAll(w11Alg.moves, true);
    expect(w11.checkMove('2U', 1).ok).toBe(true);
    expect(w11.checkMove('3U', 1).ok).toBe(true);
    w11.apply({ token: '2U', amount: 1 }, true);
    expect(w11.hasOverlaps()).toBe(false);

    const w11f = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x11-ii')));
    w11f.apply({ token: 'F', amount: 1 }, true);
    expect(w11f.checkMove('3U', 1).ok).toBe(false); // straddled by rotated middle edge!
  });

  it('enforces Calvin\'s 3×3×5 Multi-Cap Extensions (L, T, Trio, Crossoid, Temple, Cross) and Camouflage cuboids', () => {
    const expectedCounts: readonly [string, number, number][] = [
      ['3x3x5-l-cube', 44, 78],
      ['3x3x5-t-cube', 53, 90],
      ['3x3x5-trio', 53, 90],
      ['3x3x5-crossoid', 62, 102],
      ['3x3x5-temple', 71, 114],
      ['3x3x5-cross', 80, 126],
    ];
    for (const [id, pcs, stks] of expectedCounts) {
      const m = buildCuboidModel(getCuboidSpec(id));
      expect(m.pieces.length, `${id} pieces`).toBe(pcs);
      expect(m.totalStickers, `${id} stickers`).toBe(stks);
    }

    // L-Cube (U, R caps): F (90°) shifts U's front strip onto R -> R stays 9/9 unlocked while U bandages!
    const lc = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x5-l-cube')));
    lc.apply({ token: 'F', amount: 1 }, true);
    expect(lc.checkMove('R', 1).ok).toBe(true);
    expect(lc.checkMove('U', 1).ok).toBe(false);
    lc.apply({ token: 'R', amount: 1 }, true);
    expect(lc.hasOverlaps()).toBe(false);

    // Crossoid (U, D, R, L caps): F (90°) keeps all 4 caps unlocked, while 2R bandages U & D!
    const xcube = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x5-crossoid')));
    xcube.apply({ token: 'F', amount: 1 }, true);
    for (const cap of ['U', 'D', 'R', 'L']) expect(xcube.checkMove(cap, 1).ok).toBe(true);
    xcube.apply({ token: '2R', amount: 1 }, true);
    expect(xcube.checkMove('U', 1).ok).toBe(false);
    expect(xcube.checkMove('D', 1).ok).toBe(false);

    // Cross Cube (all 6 caps): every core turn preserves all 6 caps 9/9!
    const cross = CuboidState.solved(buildCuboidModel(getCuboidSpec('3x3x5-cross')));
    cross.applyAll(
      [
        { token: '2R', amount: 1 },
        { token: 'U', amount: 1 },
        { token: '2F', amount: -1 },
      ],
      true,
    );
    for (const cap of ['U', 'D', 'R', 'L', 'F', 'B']) expect(cross.checkMove(cap, 1).ok).toBe(true);

    // WitEden 3×3×2 Camouflage (shifted single Y cut at +1) & 4×4×2 Camouflage: both U & D exist and R 90° shape-shifts!
    for (const id of ['3x3x2-camouflage', '4x4x2-camouflage']) {
      const cam = CuboidState.solved(buildCuboidModel(getCuboidSpec(id)));
      expect(cam.checkMove('U', 1).ok).toBe(true);
      expect(cam.checkMove('D', 1).ok).toBe(true);
      cam.apply({ token: 'R', amount: 1 }, true);
      expect(cam.isCuboidShape()).toBe(false);
      expect(cam.hasOverlaps()).toBe(false);
    }
  });
});
