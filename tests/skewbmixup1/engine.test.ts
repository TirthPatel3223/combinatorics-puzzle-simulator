import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { CIRCLES, CORNERS, ORIENTATION_TABLE } from '../../src/skewbmixup1/geometry';
import { EXAMPLES, examplesFor, invertTurn, parseTurns, resolveAlgorithm, turnFor } from '../../src/skewbmixup1/notation';
import { buildModel } from '../../src/skewbmixup1/pieces';
import { generateScramble } from '../../src/skewbmixup1/scramble';
import { Mixup1State } from '../../src/skewbmixup1/state';

describe('MeiLong Skewb Mixup I engine', () => {
  const model = buildModel();

  it('has 38 pieces (6 centers, 8 corners, 24 half-circles) and 54 colored faces', () => {
    expect(model.pieces.length).toBe(38);
    expect(model.centerIds.length).toBe(6);
    expect(model.cornerIds.length).toBe(8);
    expect(model.halfIds.length).toBe(24);
    const totalStickers = model.pieces.reduce((s, p) => s + p.stickers.length, 0);
    expect(totalStickers).toBe(54);
    expect(ORIENTATION_TABLE.size).toBe(120);
  });

  it('blocks all 12 circle turns at cube shape and unlocks 3 circles on ±60° Skewb turn', () => {
    const st = Mixup1State.solved(model);
    expect(st.isSolved()).toBe(true);
    expect(st.isCubeShape()).toBe(true);
    expect(st.alignedCircles()).toEqual([]);
    for (const c of CIRCLES) expect(st.canTurn(c)).toBe(false);
    for (const c of CORNERS) expect(st.canTurn(c.name)).toBe(true);

    // Skew UFR +60° -> aligns UB, FL, DR
    st.apply(turnFor('UFR', 1, 60));
    expect(st.isCubeShape()).toBe(false);
    expect(st.activeSkewedCorner()).toBe('UFR');
    const aligned = st.alignedCircles().map((c) => c.name).sort();
    expect(aligned).toEqual(['DR', 'FL', 'UB']);

    // Other 3 Skewb diagonals are blocked while UFR is at 60°
    expect(st.canTurn('UFL')).toBe(false);
    expect(st.canTurn('UBR')).toBe(false);
    expect(st.canTurn('DFR')).toBe(false);
    // UFR itself can finish +60°, return -60°, or jump 120°
    expect(st.canTurn('UFR', 1)).toBe(true);
    expect(st.canTurn('UFR', 2)).toBe(true);

    // Flip UB 180° and close UFR-60 -> back in cube shape with exactly 2 half-circles swapped!
    st.apply(turnFor('UB', 1, 180));
    st.apply(turnFor('UFR', -1, 60));
    expect(st.isCubeShape()).toBe(true);
    expect(st.isSolved()).toBe(false);
    expect(st.unsolvedHalves()).toBe(2);
    for (const id of model.cornerIds) expect(st.orient[id]).toBe(0);
    for (const id of model.centerIds) expect(st.orient[id]).toBe(0);
  });

  it('has order 3 for Skewb 120°, order 6 for Skewb 60°, and order 2 for Circle 180°', () => {
    const st = Mixup1State.solved(model);
    for (let k = 0; k < 3; k++) st.apply(turnFor('UFR', 1, 120));
    expect(st.isSolved()).toBe(true);

    for (let k = 0; k < 6; k++) st.apply(turnFor('UFL', 1, 60));
    expect(st.isSolved()).toBe(true);

    st.apply(turnFor('UFR', 1, 60));
    st.apply(turnFor('UB', 1, 180));
    st.apply(turnFor('UB', 1, 180));
    st.apply(turnFor('UFR', -1, 60));
    expect(st.isSolved()).toBe(true);
  });

  it('verifies all example algorithms and pure half-circle 3-cycle', () => {
    for (const ex of EXAMPLES) {
      const p = parseTurns(ex.text);
      expect(p.ok, ex.name).toBe(true);
      if (!p.ok) continue;
      const st = Mixup1State.solved(model);
      const r = resolveAlgorithm(st, p.turns);
      expect(r.ok, ex.name).toBe(true);
      if (!r.ok) continue;
      for (const t of r.turns) st.apply(t);
      expect(st.isCubeShape(), ex.name).toBe(true);
      expect(st.isSolved(), ex.name).toBe(false);

      if (ex.name.includes('3-cycle')) {
        // Pure half-circle 3-cycle: 0 corners moved, 0 centers moved, exactly 3 half-circles off home!
        for (const id of model.cornerIds) expect(st.orient[id]).toBe(0);
        for (const id of model.centerIds) expect(st.orient[id]).toBe(0);
        expect(st.unsolvedHalves()).toBe(3);
      }
    }
  });

  it('accepts reversed circle pairs (BU -> UB) and shorthand ± (UFR+ -> UFR+60)', () => {
    const p = parseTurns('UFR+ BU UFR-');
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const st = Mixup1State.solved(model);
    const r = resolveAlgorithm(st, p.turns);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.turns.map((t) => t.label)).toEqual(['UFR+60', 'UB', 'UFR-60']);
    for (const t of r.turns) st.apply(t);
    expect(st.unsolvedHalves()).toBe(2);
  });

  it('generates deterministic scrambles that mix thoroughly and invert to solved', () => {
    let totalHalves = 0;
    let totalDisplaced = 0;
    const seeds = [1, 2, 3, 4, 5, 20261215];
    for (const seed of seeds) {
      const scr = generateScramble(model, mulberry32(seed));
      const parsed = parseTurns(scr.text);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;
      const st = Mixup1State.solved(model);
      const res = resolveAlgorithm(st, parsed.turns);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      for (const t of res.turns) st.apply(t);

      expect(st.isCubeShape()).toBe(true);
      expect(st.isSolved()).toBe(false);
      totalHalves += st.unsolvedHalves();
      totalDisplaced += st.displacedCount();

      for (let i = res.turns.length - 1; i >= 0; i--) {
        st.apply(invertTurn(res.turns[i]));
      }
      expect(st.isSolved()).toBe(true);
    }
    const avgHalves = totalHalves / seeds.length;
    const avgDisp = totalDisplaced / seeds.length;
    console.log(`Scramble mixing avg over ${seeds.length} seeds: ${avgHalves.toFixed(1)}/24 half-circles, ${avgDisp.toFixed(1)}/38 pieces`);
    expect(avgHalves).toBeGreaterThan(16);
    expect(avgDisp).toBeGreaterThan(26);
  });
});

describe('MeiLong Skewb Mixup II & III engines', () => {
  for (const spec of [
    {
      variant: 2 as const,
      name: 'Mixup II',
      pieces: 62,
      sectors: 48,
      stickers: 78,
      stepDeg: 90,
      circleOrder: 4,
      flatMove: 'UB2',
      minAvgSectors: 32,
      minAvgDisp: 42,
    },
    {
      variant: 3 as const,
      name: 'Mixup III',
      pieces: 86,
      sectors: 72,
      stickers: 102,
      stepDeg: 60,
      circleOrder: 6,
      flatMove: 'UB3',
      minAvgSectors: 48,
      minAvgDisp: 58,
    },
  ]) {
    it(`${spec.name}: builds ${spec.pieces} pieces (${spec.sectors} sectors) and ${spec.stickers} stickers`, () => {
      const model = buildModel(spec.variant);
      expect(model.pieces.length).toBe(spec.pieces);
      expect(model.centerIds.length).toBe(6);
      expect(model.cornerIds.length).toBe(8);
      expect(model.sectorIds.length).toBe(spec.sectors);
      const totalStickers = model.pieces.reduce((s, p) => s + p.stickers.length, 0);
      expect(totalStickers).toBe(spec.stickers);
    });

    it(`${spec.name}: shape-shifts on ${spec.stepDeg}° circle stops, blocks invalid angles, and turns Skewb with wings`, () => {
      const model = buildModel(spec.variant);
      const st = Mixup1State.solved(model);

      // Step-gated notation rejects non-multiples of stepDeg
      const badDeg = spec.variant === 2 ? 'UB+60' : 'UB+45';
      expect(parseTurns(badDeg, spec.variant).ok).toBe(false);

      // Skew UFR +60°, rotate UB by stepDeg, close UFR-60° -> Skewb-aligned with protruding wings
      st.apply(turnFor('UFR', 1, 60, spec.variant));
      st.apply(turnFor('UB', 1, spec.stepDeg, spec.variant));
      st.apply(turnFor('UFR', -1, 60, spec.variant));

      expect(st.isSkewbAligned()).toBe(true);
      expect(st.isCubeShape()).toBe(false);
      expect(st.protrudingSectors()).toBeGreaterThan(0);

      // Shape-shifted Skewb turn UFL 120° succeeds cleanly
      expect(st.canTurn('UFL')).toBe(true);
      st.apply(turnFor('UFL', 1, 120, spec.variant));
      st.apply(turnFor('UFL', -1, 120, spec.variant));
      expect(st.protrudingSectors()).toBeGreaterThan(0);

      // Finishing the remaining circle turns restores cube shape
      const fin = parseTurns(`UFR+60 UB${spec.circleOrder - 1} UFR-60`, spec.variant);
      expect(fin.ok).toBe(true);
      if (fin.ok) {
        const res = resolveAlgorithm(st, fin.turns);
        expect(res.ok).toBe(true);
        if (res.ok) for (const t of res.turns) st.apply(t);
      }
      expect(st.isSolved()).toBe(true);

      // 180° circle turn stays cube-shape
      const flat = parseTurns(`UFR+60 ${spec.flatMove} UFR-60`, spec.variant);
      expect(flat.ok).toBe(true);
      if (flat.ok) {
        const res = resolveAlgorithm(st, flat.turns);
        expect(res.ok).toBe(true);
        if (res.ok) for (const t of res.turns) st.apply(t);
      }
      expect(st.isCubeShape()).toBe(true);
      expect(st.isSolved()).toBe(false);
      expect(st.unsolvedSectors()).toBeGreaterThan(0);
    });

    it(`${spec.name}: verifies example algorithms and scramble mixing + exact inversion`, { timeout: 120000 }, () => {
      const model = buildModel(spec.variant);
      for (const ex of examplesFor(spec.variant)) {
        const p = parseTurns(ex.text, spec.variant);
        expect(p.ok, ex.name).toBe(true);
        if (!p.ok) continue;
        const st = Mixup1State.solved(model);
        const r = resolveAlgorithm(st, p.turns);
        expect(r.ok, ex.name).toBe(true);
        if (!r.ok) continue;
        for (const t of r.turns) st.apply(t);
        expect(st.isSkewbAligned(), ex.name).toBe(true);
        expect(st.isSolved(), ex.name).toBe(false);
      }

      let totalSec = 0;
      let totalDisp = 0;
      const seeds = [1, 2, 3, 4, 5, 20261215];
      for (const seed of seeds) {
        const scr = generateScramble(model, mulberry32(seed));
        const parsed = parseTurns(scr.text, spec.variant);
        expect(parsed.ok).toBe(true);
        if (!parsed.ok) continue;
        const st = Mixup1State.solved(model);
        const res = resolveAlgorithm(st, parsed.turns);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        for (const t of res.turns) st.apply(t);
        expect(st.isSkewbAligned()).toBe(true);
        expect(st.isSolved()).toBe(false);
        totalSec += st.unsolvedSectors();
        totalDisp += st.displacedCount();

        for (let i = res.turns.length - 1; i >= 0; i--) {
          st.apply(invertTurn(res.turns[i], spec.variant));
        }
        expect(st.isSolved()).toBe(true);
      }
      const avgSec = totalSec / seeds.length;
      const avgDisp = totalDisp / seeds.length;
      console.log(
        `${spec.name} scramble mixing avg over ${seeds.length} seeds: ${avgSec.toFixed(1)}/${spec.sectors} sectors, ${avgDisp.toFixed(1)}/${spec.pieces} pieces`,
      );
      expect(avgSec).toBeGreaterThan(spec.minAvgSectors);
      expect(avgDisp).toBeGreaterThan(spec.minAvgDisp);
    });
  }
});
