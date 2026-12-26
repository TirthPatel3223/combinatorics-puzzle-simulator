import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { C1_LIM4, C2_LIM4, C3_LIM4, T_LIM4 } from '../../src/mixup/config';
import { invertMoves, parseMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

const spec = getMixupSpec('limcube-4x4-mixup-ii');

describe('LimCube 4x4 Mixup II geometry & pieces', () => {
  const state = MixupState.solved(spec);

  it('builds 206 pieces and 222 stickers (37 per face)', () => {
    expect(state.pieces).toHaveLength(206);
    expect(state.pieces.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(state.pieces.filter((p) => p.kind === 'center')).toHaveLength(6);
    expect(state.pieces.filter((p) => p.kind === 'strip30-inner')).toHaveLength(48);
    expect(state.pieces.filter((p) => p.kind === 'strip30-med')).toHaveLength(96);
    expect(state.pieces.filter((p) => p.kind === 'strip30-outer')).toHaveLength(48);

    for (const face of ['U', 'D', 'F', 'B', 'R', 'L'] as const) {
      const count = state.pieces.reduce(
        (n, p) => n + p.stickers.filter((s) => s.face === face).length,
        0,
      );
      expect(count, `${face} stickers`).toBe(37);
    }
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(222);
    expect(state.isSolved().solved).toBe(true);
  });

  it('lays every face sticker on the exact fitted cut constants T, C1, C2, C3 and 1 - C3 == T', () => {
    expect(1 - C3_LIM4).toBeCloseTo(T_LIM4, 12);
    expect(C2_LIM4).toBeCloseTo(1 / Math.sqrt(3), 12);

    const faceRects = (face: 'U' | 'D' | 'F' | 'B' | 'R' | 'L') => {
      const axis = face === 'U' || face === 'D' ? 1 : face === 'F' || face === 'B' ? 2 : 0;
      const sign = face === 'U' || face === 'F' || face === 'R' ? 1 : -1;
      const uAx = axis === 1 ? 0 : axis === 2 ? 0 : 2;
      const vAx = axis === 1 ? 2 : 1;
      const rects: { u: [number, number]; v: [number, number] }[] = [];
      for (const p of state.pieces) {
        if (!p.stickers.some((s) => s.face === face)) continue;
        const onFace = p.poly.vertices.filter((pt) => Math.abs(pt[axis] - sign) < 1e-9);
        const us = onFace.map((pt) => pt[uAx]);
        const vs = onFace.map((pt) => pt[vAx]);
        rects.push({ u: [Math.min(...us), Math.max(...us)], v: [Math.min(...vs), Math.max(...vs)] });
      }
      return rects;
    };

    const near = (a: number, b: number) => Math.abs(a - b) < 1e-7;
    const hasRect = (
      rects: readonly { u: [number, number]; v: [number, number] }[],
      u0: number,
      u1: number,
      v0: number,
      v1: number,
    ) => rects.some((r) => near(r.u[0], u0) && near(r.u[1], u1) && near(r.v[0], v0) && near(r.v[1], v1));

    const bands = [
      [T_LIM4, C1_LIM4],
      [C1_LIM4, C2_LIM4],
      [C2_LIM4, C3_LIM4],
      [C3_LIM4, 1],
    ] as const;

    for (const fid of ['U', 'D', 'F', 'B', 'R', 'L'] as const) {
      const rects = faceRects(fid);
      expect(rects).toHaveLength(37);
      // Fused 2x2 center [-T, T]^2
      expect(hasRect(rects, -T_LIM4, T_LIM4, -T_LIM4, T_LIM4)).toBe(true);
      // All 4 cross arms split at 0 (2x4 per arm)
      for (const [lo, hi] of bands) {
        for (const [a0, a1] of [[-T_LIM4, 0], [0, T_LIM4]] as const) {
          expect(hasRect(rects, a0, a1, lo, hi)).toBe(true);
          expect(hasRect(rects, a0, a1, -hi, -lo)).toBe(true);
          expect(hasRect(rects, lo, hi, a0, a1)).toBe(true);
          expect(hasRect(rects, -hi, -lo, a0, a1)).toBe(true);
        }
      }
    }
  });

  it('builds one watertight non-split sticker polygon per sticker', () => {
    const specs = buildAllPieceMeshSpecs(state.pieces);
    for (let i = 0; i < specs.length; i++) {
      expect(specs[i].stickers, state.pieces[i].label).toHaveLength(state.pieces[i].stickers.length);
      specs[i].bodyGeo.dispose();
      specs[i].pickGeo.dispose();
      for (const s of specs[i].stickers) s.geometry.dispose();
    }
  });
});

describe('LimCube 4x4 Mixup II moves, bandaging & scramble', () => {
  it('bandages all 12 zero-plane slices from solved and dynamically unlocks each axis after parking equator centers', () => {
    const st = MixupState.solved(spec);
    const legal = st.legalSlices().map((s) => s.id).sort();
    expect(legal).toEqual(['B', 'D', 'E', 'F', 'L', 'M', 'R', 'S', 'U']);

    // Parking all 4 equator centers off y=0 via E R L unlocks Uw/Dw/Eu/Ed
    for (const m of parseMoves('E R L', st.sliceMap)) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.checkTurn('Eu', 1).ok).toBe(true);
    expect(st.checkTurn('Ed', -2).ok).toBe(true);
    expect(st.checkTurn('Uw', 1).ok).toBe(true);
    expect(st.checkTurn('Dw', 2).ok).toBe(true);
    expect(st.tryTurn('Eu', 1)).toBe(true);
    expect(st.tryTurn('Uw', 1)).toBe(true);
    expect(st.tryTurn('Uw', -1)).toBe(true);
    expect(st.tryTurn('Eu', -1)).toBe(true);
    for (const m of invertMoves(parseMoves('E R L', st.sliceMap))) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.isSolved().solved).toBe(true);

    // Parking off x=0 via M U D unlocks Rw/Lw/Mr/Ml
    for (const m of parseMoves('M U D', st.sliceMap)) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.checkTurn('Mr', 1).ok).toBe(true);
    expect(st.checkTurn('Rw', 1).ok).toBe(true);
    for (const m of invertMoves(parseMoves('M U D', st.sliceMap))) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.isSolved().solved).toBe(true);

    // Parking off z=0 via S R L unlocks Fw/Bw/Sf/Sb
    for (const m of parseMoves('S R L', st.sliceMap)) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.checkTurn('Sf', 1).ok).toBe(true);
    expect(st.checkTurn('Fw', 1).ok).toBe(true);
    for (const m of invertMoves(parseMoves('S R L', st.sliceMap))) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.isSolved().solved).toBe(true);
  });

  it('scrambles deterministically, mixes every orbit and shape-shifts, separates 1x1 strip pairs, and undoes to solved', () => {
    const seeds = [101, 202, 303];
    for (const seed of seeds) {
      const s = MixupState.solved(spec);
      const t0 = performance.now();
      const moves = scrambleMixup(s, undefined, seed);
      const dtMs = performance.now() - t0;
      expect(dtMs).toBeLessThan(30_000); // a guard against endless searches; a busy CI runner is several times slower
      expect(moves.length).toBeGreaterThanOrEqual(45);

      const replay = MixupState.solved(spec);
      for (const m of moves) expect(replay.tryTurn(m.slice, m.steps)).toBe(true);
      for (let i = 0; i < s.pieces.length; i++) {
        const a = s.getPieceMatrix(i);
        const b = replay.getPieceMatrix(i);
        for (let k = 0; k < 9; k++) expect(a[k]).toBeCloseTo(b[k], 9);
      }

      let moved = 0;
      let offCube = 0;
      let centersMoved = 0;
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.getOrientationIndex(i) !== 0) {
          moved++;
          if (s.pieces[i].kind === 'center') centersMoved++;
        }
        const m = s.getPieceMatrix(i);
        if (!m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) offCube++;
      }
      expect(moved / s.pieces.length).toBeGreaterThanOrEqual(0.9);
      expect(centersMoved).toBe(6);
      expect(offCube).toBeGreaterThanOrEqual(12);

      // Adjacent 1x1 strip halves (m- vs m+) across arms should be pulled apart
      let splitPairs = 0;
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.pieces[i].kind === 'strip30-inner' && s.pieces[i + 4]?.kind === 'strip30-inner') {
          if (s.pieces[i].label.endsWith('-m-') && s.pieces[i + 4].label.endsWith('-m+')) {
            if (s.getOrientationIndex(i) !== s.getOrientationIndex(i + 4)) splitPairs++;
          }
        }
      }
      expect(splitPairs).toBeGreaterThanOrEqual(16);

      for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
    }

    // Check random legal walks stay inverse-reversible
    const rng = mulberry32(77);
    const walk = MixupState.solved(spec);
    const hist = [];
    for (let k = 0; k < 60; k++) {
      const legal = walk.legalSlices();
      const sl = legal[Math.floor(rng() * legal.length)];
      const steps =
        sl.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 6][Math.floor(rng() * 7)];
      if (walk.tryTurn(sl.id, steps)) hist.push({ slice: sl.id, steps });
    }
    for (const m of invertMoves(hist)) expect(walk.tryTurn(m.slice, m.steps)).toBe(true);
    expect(walk.isSolved().solved).toBe(true);
  }, 20_000);
});
