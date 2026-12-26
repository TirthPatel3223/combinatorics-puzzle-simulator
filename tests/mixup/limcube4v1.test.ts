import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { C1_LIM4, C2_LIM4, C3_LIM4, T_LIM4 } from '../../src/mixup/config';
import { invertMoves, parseMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

const spec = getMixupSpec('limcube-4x4-mixup-i');

describe('LimCube 4x4 Mixup I geometry & pieces', () => {
  const state = MixupState.solved(spec);

  it('builds 200 pieces and 240 stickers (40 per face, 36 per middle ring)', () => {
    expect(state.pieces).toHaveLength(200);
    expect(state.pieces.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(state.pieces.filter((p) => p.kind === 'center')).toHaveLength(24);
    expect(state.pieces.filter((p) => p.kind === 'edge')).toHaveLength(24);
    expect(state.pieces.filter((p) => p.kind === 'strip30-inner')).toHaveLength(48);
    expect(state.pieces.filter((p) => p.kind === 'strip30-med')).toHaveLength(96);

    const perFace = new Map<string, number>();
    for (const p of state.pieces) {
      for (const s of p.stickers) perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
    }
    for (const f of ['U', 'D', 'F', 'B', 'R', 'L']) {
      expect(perFace.get(f), `face ${f}`).toBe(40);
    }
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(240);
    expect(state.isSolved().solved).toBe(true);

    // Every thin inner slice (30° ring) carries exactly 36 pieces
    for (const id of ['Eu', 'Ed', 'Mr', 'Ml', 'Sf', 'Sb'] as const) {
      const check = state.checkTurn(id, 1);
      expect(check.ok).toBe(true);
      if (check.ok) expect(check.movingIndices, id).toHaveLength(36);
    }
  });

  it('lays every face sticker on the exact fitted cut constants T, C1, C2, C3 and 1 - C3 == T', () => {
    expect(1 - C3_LIM4).toBeCloseTo(T_LIM4, 12);
    expect(C2_LIM4).toBeCloseTo(1 / Math.sqrt(3), 12);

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
      const axis = fid === 'U' || fid === 'D' ? 1 : fid === 'F' || fid === 'B' ? 2 : 0;
      const sign = fid === 'U' || fid === 'F' || fid === 'R' ? 1 : -1;
      const uAx = axis === 1 ? 0 : axis === 2 ? 0 : 2;
      const vAx = axis === 1 ? 2 : 1;
      const rects: { u: [number, number]; v: [number, number] }[] = [];
      for (const p of state.pieces) {
        if (!p.stickers.some((s) => s.face === fid)) continue;
        const onFace = p.poly.vertices.filter((pt) => Math.abs(pt[axis] - sign) < 1e-9);
        const us = onFace.map((pt) => pt[uAx]);
        const vs = onFace.map((pt) => pt[vAx]);
        rects.push({ u: [Math.min(...us), Math.max(...us)], v: [Math.min(...vs), Math.max(...vs)] });
      }
      expect(rects).toHaveLength(40);
      for (const [u0, u1] of [[-T_LIM4, 0], [0, T_LIM4]] as const) {
        for (const [v0, v1] of [[-T_LIM4, 0], [0, T_LIM4]] as const) {
          expect(hasRect(rects, u0, u1, v0, v1)).toBe(true);
        }
      }
      for (const [lo, hi] of bands) {
        for (const [w0, w1] of [[-T_LIM4, 0], [0, T_LIM4]] as const) {
          expect(hasRect(rects, lo, hi, w0, w1)).toBe(true);
          expect(hasRect(rects, -hi, -lo, w0, w1)).toBe(true);
          expect(hasRect(rects, w0, w1, lo, hi)).toBe(true);
          expect(hasRect(rects, w0, w1, -hi, -lo)).toBe(true);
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

describe('LimCube 4x4 Mixup I moves, commutators & scramble', () => {
  it('allows all 21 slices from solved and supports independent 30°/60° middle slices', () => {
    const st = MixupState.solved(spec);
    expect(st.legalSlices()).toHaveLength(21);

    // Independent 30° and 60° equatorial slices stay clear of R/F 90° turns
    expect(st.tryTurn('Eu', 1)).toBe(true);
    expect(st.tryTurn('Ed', -2)).toBe(true);
    expect(st.tryTurn('R', 1)).toBe(true);
    expect(st.tryTurn('F', -1)).toBe(true);
    expect(st.tryTurn('F', 1)).toBe(true);
    expect(st.tryTurn('R', -1)).toBe(true);
    expect(st.tryTurn('Ed', 2)).toBe(true);
    expect(st.tryTurn('Eu', -1)).toBe(true);
    expect(st.isSolved().solved).toBe(true);
  });

  it('reproduces published pure 3-cycle and 2+2+2 commutators cleanly and reverses back to solved', () => {
    const countMoved = (movesText: string) => {
      const s = MixupState.solved(spec);
      const seq = parseMoves(movesText, s.sliceMap);
      expect(seq.length).toBeGreaterThan(0);
      for (const m of seq) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      const counts = new Map<string, number>();
      let total = 0;
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.getOrientationIndex(i) !== 0) {
          total++;
          const k = s.pieces[i].kind;
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
      for (const m of invertMoves(seq)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
      return { total, counts };
    };

    // (2U+ R2 2U- L2) x 2 (rline pure wing 3-cycle on U/F/L)
    const rline = countMoved("Eu R2 Eu' L2 Eu R2 Eu' L2");
    expect(rline.total).toBe(3);
    expect(rline.counts.get('strip30-inner')).toBe(3);

    // [2D-:[L2,[2U-:R2]]] = Ed' L2 Eu' R2 Eu L2 Eu' R2 Eu Ed (1 Edge + 2 Inner-X 3-cycle)
    const edgeIn = countMoved("Ed' L2 Eu' R2 Eu L2 Eu' R2 Eu Ed");
    expect(edgeIn.total).toBe(3);
    expect(edgeIn.counts.get('edge')).toBe(1);
    expect(edgeIn.counts.get('strip30-inner')).toBe(2);

    // [2B+ L' : [R2, [2U+ : L2]]] (pure 3-cycle on strip30-inner)
    const pureIn = countMoved("Sb L' R2 Eu L2 Eu' R2 Eu L2' Eu' L Sb'");
    expect(pureIn.total).toBe(3);
    expect(pureIn.counts.get('strip30-inner')).toBe(3);

    // [2B-:M'] L' [2B-:M']' L (2 centers + 2 mid-X + 2 mid-X / B2+B3 6-piece cycle)
    const ctrEdge = countMoved("Sb' M3' Sb L' Sb' M3 Sb L");
    expect(ctrEdge.total).toBe(6);
    expect(ctrEdge.counts.get('center')).toBe(2);
    expect(ctrEdge.counts.get('strip30-med')).toBe(4);
  });

  it('scrambles deterministically, mixes all 6 center faces and wings, and undoes to solved', () => {
    for (const seed of [101, 202, 303]) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed);
      expect(moves.length).toBeGreaterThanOrEqual(45);

      // Deterministic replay
      const replay = MixupState.solved(spec);
      for (const m of moves) expect(replay.tryTurn(m.slice, m.steps)).toBe(true);
      for (let i = 0; i < s.pieces.length; i++) {
        const a = s.getPieceMatrix(i);
        const b = replay.getPieceMatrix(i);
        for (let k = 0; k < 9; k++) expect(a[k]).toBeCloseTo(b[k], 9);
      }

      // Every center face (4 pieces each) is split, >=90% pieces moved, >=16 off-cube
      const byFace = new Map<string, Set<number>>();
      let moved = 0;
      let offCube = 0;
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.getOrientationIndex(i) !== 0) moved++;
        const m = s.getPieceMatrix(i);
        if (!m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) offCube++;
        if (s.pieces[i].kind === 'center') {
          const f = s.pieces[i].label.split('-')[1];
          const set = byFace.get(f) ?? new Set<number>();
          set.add(s.getOrientationIndex(i));
          byFace.set(f, set);
        }
      }
      for (const [f, set] of byFace) {
        expect(set.size, `seed ${seed} center ${f}`).toBeGreaterThan(1);
      }
      expect(moved / s.pieces.length).toBeGreaterThanOrEqual(0.9);
      expect(offCube).toBeGreaterThanOrEqual(16);

      for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
    }

    // Random legal 80-move walk stays inverse-reversible
    const rng = mulberry32(88);
    const walk = MixupState.solved(spec);
    const hist = [];
    for (let k = 0; k < 80; k++) {
      const legal = walk.legalSlices();
      const sl = legal[Math.floor(rng() * legal.length)];
      const steps = sl.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 6][Math.floor(rng() * 7)];
      if (walk.tryTurn(sl.id, steps)) hist.push({ slice: sl.id, steps });
    }
    for (const m of invertMoves(hist)) expect(walk.tryTurn(m.slice, m.steps)).toBe(true);
    expect(walk.isSolved().solved).toBe(true);
  });
});
