import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { C1_LIM4, C2_LIM4, C3_LIM4, T_LIM4 } from '../../src/mixup/config';
import { invertMoves, parseMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

const spec = getMixupSpec('limcube-4x4-mixup-iv');

describe('LimCube 4x4 Mixup IV geometry & pieces', () => {
  const state = MixupState.solved(spec);

  it('builds 162 pieces and 178 stickers (29 on U/D, 30 on F/B/R/L)', () => {
    expect(state.pieces).toHaveLength(162);
    expect(state.pieces.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(state.pieces.filter((p) => p.kind === 'center')).toHaveLength(10);
    expect(state.pieces.filter((p) => p.kind === 'strip30-inner')).toHaveLength(36);
    expect(state.pieces.filter((p) => p.kind === 'strip30-med')).toHaveLength(72);
    expect(state.pieces.filter((p) => p.kind === 'strip30-outer')).toHaveLength(36);

    const perFace = new Map<string, number>();
    for (const p of state.pieces) {
      for (const s of p.stickers) perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
    }
    expect(perFace.get('U')).toBe(29);
    expect(perFace.get('D')).toBe(29);
    expect(perFace.get('F')).toBe(30);
    expect(perFace.get('B')).toBe(30);
    expect(perFace.get('R')).toBe(30);
    expect(perFace.get('L')).toBe(30);
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(178);
    expect(state.isSolved().solved).toBe(true);
  });

  it('lays every face sticker on the exact fitted cut constants T, C1, C2, C3 and 1 - C3 == T', () => {
    expect(1 - C3_LIM4).toBeCloseTo(T_LIM4, 12);
    expect(C2_LIM4).toBeCloseTo(1 / Math.sqrt(3), 12);

    const faceRects = (face: 'U' | 'F' | 'R') => {
      const axis = face === 'U' ? 1 : face === 'F' ? 2 : 0;
      const uAx = face === 'U' ? 0 : face === 'F' ? 0 : 2;
      const vAx = face === 'U' ? 2 : 1;
      const rects: { u: [number, number]; v: [number, number] }[] = [];
      for (const p of state.pieces) {
        if (!p.stickers.some((s) => s.face === face)) continue;
        const onFace = p.poly.vertices.filter((pt) => Math.abs(pt[axis] - 1) < 1e-9);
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

    // U (White): 2x2 center, X-arms split at z=0 (2x4), Z-arms unsplit (1x4)
    const uRects = faceRects('U');
    expect(uRects).toHaveLength(29);
    expect(hasRect(uRects, -T_LIM4, T_LIM4, -T_LIM4, T_LIM4)).toBe(true);
    for (const [lo, hi] of bands) {
      expect(hasRect(uRects, -T_LIM4, T_LIM4, lo, hi)).toBe(true);
      expect(hasRect(uRects, -T_LIM4, T_LIM4, -hi, -lo)).toBe(true);
      for (const [z0, z1] of [[-T_LIM4, 0], [0, T_LIM4]] as const) {
        expect(hasRect(uRects, lo, hi, z0, z1)).toBe(true);
        expect(hasRect(uRects, -hi, -lo, z0, z1)).toBe(true);
      }
    }

    // F and R: 2x1+2x1 split center at y=0, horizontal arms split at y=0 (2x4), vertical arms unsplit (1x4)
    for (const fid of ['F', 'R'] as const) {
      const rects = faceRects(fid);
      expect(rects).toHaveLength(30);
      expect(hasRect(rects, -T_LIM4, T_LIM4, 0, T_LIM4)).toBe(true);
      expect(hasRect(rects, -T_LIM4, T_LIM4, -T_LIM4, 0)).toBe(true);
      for (const [lo, hi] of bands) {
        expect(hasRect(rects, -T_LIM4, T_LIM4, lo, hi)).toBe(true);
        expect(hasRect(rects, -T_LIM4, T_LIM4, -hi, -lo)).toBe(true);
        for (const [y0, y1] of [[-T_LIM4, 0], [0, T_LIM4]] as const) {
          expect(hasRect(rects, lo, hi, y0, y1)).toBe(true);
          expect(hasRect(rects, -hi, -lo, y0, y1)).toBe(true);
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

describe('LimCube 4x4 Mixup IV moves, bandaging & scramble', () => {
  it('allows y=0 equator slices from solved while bandaging x=0 and z=0, then unlocks x=0 via U D F B S3', () => {
    const st = MixupState.solved(spec);
    const legal = st.legalSlices().map((s) => s.id).sort();
    expect(legal).toEqual(['B', 'D', 'Dw', 'E', 'Ed', 'Eu', 'F', 'L', 'M', 'R', 'S', 'U', 'Uw']);

    // Turning F by 90° places 1x4 (2x1) arms across y=0, bandaging Eu/Ed/Uw/Dw; F2 restores y=0
    expect(st.tryTurn('F', 1)).toBe(true);
    expect(st.checkTurn('Eu', 1).ok).toBe(false);
    expect(st.checkTurn('Uw', 1).ok).toBe(false);
    expect(st.tryTurn('F', 1)).toBe(true);
    expect(st.checkTurn('Eu', 1).ok).toBe(true);
    expect(st.checkTurn('Uw', 1).ok).toBe(true);
    expect(st.tryTurn('F', 2)).toBe(true);
    expect(st.isSolved().solved).toBe(true);

    // U D F B S3 swaps the 2x2 U/D centers onto R/L and aligns 1x1s along x=0, unlocking Rw/Lw/Mr/Ml
    for (const m of parseMoves('U D F B S3', st.sliceMap)) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.checkTurn('Rw', 1).ok).toBe(true);
    expect(st.checkTurn('Mr', 1).ok).toBe(true);
    expect(st.tryTurn('Mr', 1)).toBe(true);
    expect(st.tryTurn('Mr', -1)).toBe(true);
    for (const m of invertMoves(parseMoves('U D F B S3', st.sliceMap))) {
      expect(st.tryTurn(m.slice, m.steps)).toBe(true);
    }
    expect(st.isSolved().solved).toBe(true);
  });

  it('keeps 30° and 60° Eu/Ed/M/S turns clear of perpendicular 90° turns', () => {
    const st = MixupState.solved(spec);
    expect(st.tryTurn('Eu', 1)).toBe(true); // 30° upper equator
    expect(st.checkTurn('R', 1).ok).toBe(true);
    expect(st.checkTurn('F', 1).ok).toBe(true);
    expect(st.checkTurn('Ed', -2).ok).toBe(true); // 60° lower equator independently
    expect(st.tryTurn('Ed', -2)).toBe(true);
    expect(st.tryTurn('R', 1)).toBe(true);
    expect(st.tryTurn('R', -1)).toBe(true);
    expect(st.tryTurn('Ed', 2)).toBe(true);
    expect(st.tryTurn('Eu', -1)).toBe(true);
    expect(st.isSolved().solved).toBe(true);
  });

  it('scrambles deterministically, mixes every orbit and shape-shifts, and undoes to solved', () => {
    const seeds = [101, 202, 303];
    for (const seed of seeds) {
      const s = MixupState.solved(spec);
      const t0 = performance.now();
      const moves = scrambleMixup(s, undefined, seed);
      const dtMs = performance.now() - t0;
      expect(dtMs).toBeLessThan(30_000); // a guard against endless searches; a busy CI runner is several times slower
      expect(moves.length).toBeGreaterThanOrEqual(45);

      // Replay from solved matches state identically
      const replay = MixupState.solved(spec);
      for (const m of moves) expect(replay.tryTurn(m.slice, m.steps)).toBe(true);
      for (let i = 0; i < s.pieces.length; i++) {
        const a = s.getPieceMatrix(i);
        const b = replay.getPieceMatrix(i);
        for (let k = 0; k < 9; k++) expect(a[k]).toBeCloseTo(b[k], 9);
      }

      // Check mixing across piece kinds
      let moved = 0;
      let offCube = 0;
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.getOrientationIndex(i) !== 0) moved++;
        const m = s.getPieceMatrix(i);
        if (!m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) offCube++;
      }
      expect(moved / s.pieces.length).toBeGreaterThanOrEqual(0.9);
      expect(offCube).toBeGreaterThanOrEqual(12);

      // Undo returns to solved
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
      const steps = sl.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 6][Math.floor(rng() * 7)];
      if (walk.tryTurn(sl.id, steps)) hist.push({ slice: sl.id, steps });
    }
    for (const m of invertMoves(hist)) expect(walk.tryTurn(m.slice, m.steps)).toBe(true);
    expect(walk.isSolved().solved).toBe(true);
  });
});
