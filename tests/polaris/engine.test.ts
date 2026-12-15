import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { CORNERS, ORIENTATION_TABLE } from '../../src/polaris/geometry';
import { ALL_60_SEQUENCE, EXAMPLES, UNSKEW_60_SEQUENCE, invertTurn, parseTurns, resolveAlgorithm, turnFor } from '../../src/polaris/notation';
import { buildModel } from '../../src/polaris/pieces';
import { generateScramble } from '../../src/polaris/scramble';
import { PolarisState } from '../../src/polaris/state';

describe('Polaris Cube engine', () => {
  const model = buildModel();

  it('has 38 pieces (6 centers, 8 corners, 24 edges) and 78 stickers', () => {
    expect(model.pieces.length).toBe(38);
    expect(model.centerIds.length).toBe(6);
    expect(model.cornerIds.length).toBe(8);
    expect(model.edgeIds.length).toBe(24);
    const totalStickers = model.pieces.reduce((s, p) => s + p.stickers.length, 0);
    expect(totalStickers).toBe(78);
    expect(ORIENTATION_TABLE.size).toBe(120);
  });

  it('blocks all 8 Skewb turns when solved, and unlocks them when all 8 corners twist 60°', () => {
    const st = PolarisState.solved(model);
    expect(st.isSolved()).toBe(true);
    expect(st.isCubeShape()).toBe(true);
    expect(st.isSkewbReady()).toBe(false);

    for (const c of CORNERS) {
      expect(st.canTurn(c.twistName)).toBe(true);
      expect(st.canTurn(c.name)).toBe(false);
    }

    // Twist only the 6 equatorial corners around UFR (all except UFR and DBL): UFR and DBL Skewb unlock!
    const partial = st.clone();
    for (const c of CORNERS) {
      if (c.name !== 'UFR' && c.name !== 'DBL') {
        partial.apply(turnFor(c.twistName, 1, 60));
      }
    }
    expect(partial.canTurn('UFR')).toBe(true);
    expect(partial.canTurn('DBL')).toBe(true);
    expect(partial.canTurn('UFL')).toBe(false);
    expect(partial.isSkewbReady()).toBe(false);

    // Twist the remaining 2 corners: all 8 Skewb axes unlock!
    partial.apply(turnFor('ufr', 1, 60));
    partial.apply(turnFor('dbl', 1, 60));
    expect(partial.isSkewbReady()).toBe(true);
    expect(partial.isCubeShape()).toBe(false);
    for (const c of CORNERS) expect(partial.canTurn(c.name)).toBe(true);
  });

  it('has order 6 for corner twists and order 3 for Skewb turns', () => {
    const st = PolarisState.solved(model);
    for (let k = 0; k < 6; k++) st.apply(turnFor('ufr', 1, 60));
    expect(st.isSolved()).toBe(true);

    const parsed = parseTurns(ALL_60_SEQUENCE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const res = resolveAlgorithm(st, parsed.turns);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    for (const t of res.turns) st.apply(t);

    for (let k = 0; k < 3; k++) st.apply(turnFor('UFR', 1, 120));
    // Unskew back
    const un = parseTurns(UNSKEW_60_SEQUENCE);
    expect(un.ok).toBe(true);
    if (!un.ok) return;
    const resUn = resolveAlgorithm(st, un.turns);
    expect(resUn.ok).toBe(true);
    if (!resUn.ok) return;
    for (const t of resUn.turns) st.apply(t);
    expect(st.isSolved()).toBe(true);
  });

  it('verifies Triple Sledgehammer and Pure Edge 5-cycle algorithms', () => {
    // Triple Sledgehammer: swaps 4 centers (U, F, R, L) and moves 16 edges, leaving 0 corners changed
    const sledgeEx = EXAMPLES.find((e) => e.name.includes('Triple Sledgehammer'))!;
    const p1 = parseTurns(sledgeEx.text);
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    const st1 = PolarisState.solved(model);
    const r1 = resolveAlgorithm(st1, p1.turns);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    for (const t of r1.turns) st1.apply(t);
    expect(st1.isCubeShape()).toBe(true);
    for (const id of model.cornerIds) expect(st1.orient[id]).toBe(0);
    const movedCenters = model.centerIds.filter((id) => st1.orient[id] !== 0);
    expect(movedCenters.length).toBe(4);

    // Pure edge 5-cycle: 0 centers, 0 corners, exactly 5 edges moved
    const edgeEx = EXAMPLES.find((e) => e.name.includes('Pure edge 5-cycle'))!;
    const p2 = parseTurns(edgeEx.text);
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    const st2 = PolarisState.solved(model);
    const r2 = resolveAlgorithm(st2, p2.turns);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    for (const t of r2.turns) st2.apply(t);
    expect(st2.isCubeShape()).toBe(true);
    for (const id of model.centerIds) expect(st2.orient[id]).toBe(0);
    for (const id of model.cornerIds) expect(st2.orient[id]).toBe(0);
    expect(st2.unsolvedEdges()).toBe(5);
  });

  it('generates valid scrambles that mix centers, corners, and edges and invert back to solved', () => {
    const rng = mulberry32(20261214);
    const scr = generateScramble(model, rng);
    expect(scr.turns.length).toBeGreaterThan(50);

    // Replay from notation text
    const parsed = parseTurns(scr.text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const st = PolarisState.solved(model);
    const resolved = resolveAlgorithm(st, parsed.turns);
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    for (const t of resolved.turns) st.apply(t);

    expect(st.isSolved()).toBe(false);
    expect(st.displacedCount()).toBeGreaterThan(25);
    expect(st.unsolvedEdges()).toBeGreaterThan(16);

    // Invert every turn in reverse order -> returns to solved!
    for (let i = resolved.turns.length - 1; i >= 0; i--) {
      st.apply(invertTurn(resolved.turns[i]));
    }
    expect(st.isSolved()).toBe(true);
  });
});
