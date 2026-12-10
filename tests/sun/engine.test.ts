import { describe, expect, it } from 'vitest';
import { CUT_C, CUT_D1, FACE_ORDER, SUN_VARIANTS, type FaceId } from '../../src/sun/config';
import { FACES } from '../../src/sun/geometry';
import { formatAlgorithm, invertAlgorithm } from '../../src/sun/notation';
import { SUN_PIECES_BY_VARIANT, type SunPiece } from '../../src/sun/pieces';
import {
  BANDAGED_ORBIT_MIX,
  BANDAGED_SHIFT_R,
  BANDAGED_SHIFT_U,
  BANDAGED_SUN_RL,
  BANDAGED_SUN_UD,
  CENTER_TRI_CYCLE,
  COMMUTATOR_FR,
  CUBE_SUN_SCRAMBLE,
  DEFAULT_SUN_SCRAMBLE,
  KITE_CYCLE_L,
  KITE_CYCLE_R,
  OUTER_JUMBLE,
  JUMBLE_CROSS,
  JUMBLE_FLIP,
  SUN_PATTERN,
  generateSunScramble,
} from '../../src/sun/scramble';
import { SunState, type SunMove } from '../../src/sun/state';

function applySeq(state: SunState, moves: readonly SunMove[]): void {
  for (const m of moves) {
    const moving = state.apply(m);
    expect(moving, `blocked at ${m.face}${m.steps}`).not.toBeNull();
  }
}

function summarize(pieces: readonly SunPiece[]) {
  const byKind: Record<string, number> = {};
  const byFace: Record<FaceId, number> = { U: 0, D: 0, F: 0, B: 0, R: 0, L: 0 };
  for (const p of pieces) {
    byKind[p.kind] = (byKind[p.kind] ?? 0) + 1;
    for (const st of p.stickers) byFace[st.face]++;
  }
  return { byKind, byFace };
}

describe('MF8 Sun Cube (standard, 122 pieces) & Bandaged Sun Cube (bandaged, 98 pieces)', () => {
  it('verifies exact D1 = sqrt(2) - 1 cut identity and 122 / 98 piece partitions', () => {
    expect(CUT_D1).toBeCloseTo(Math.SQRT2 - 1, 12);
    expect(CUT_C).toBeCloseTo(2 - Math.SQRT2, 12);
    // D2 = 1 - D1*sqrt(2) equals D1 (no thin_bar layer)
    expect(1 - CUT_D1 * Math.SQRT2).toBeCloseTo(CUT_D1, 12);

    const std = SUN_PIECES_BY_VARIANT.standard;
    expect(std.length).toBe(SUN_VARIANTS.standard.pieces);
    expect(std.reduce((s, p) => s + p.stickers.length, 0)).toBe(SUN_VARIANTS.standard.totalStickers);
    const stdSum = summarize(std);
    expect(stdSum.byKind).toEqual({
      corner: 8,
      center_oct: 6,
      center_tri: 24,
      inner_tri: 24,
      outer_tri: 12,
      kite: 48,
    });
    expect(stdSum.byFace).toEqual({ U: 25, D: 25, F: 25, B: 25, R: 25, L: 25 });

    const ban = SUN_PIECES_BY_VARIANT.bandaged;
    expect(ban.length).toBe(SUN_VARIANTS.bandaged.pieces);
    expect(ban.reduce((s, p) => s + p.stickers.length, 0)).toBe(SUN_VARIANTS.bandaged.totalStickers);
    const banSum = summarize(ban);
    expect(banSum.byKind).toEqual({
      corner: 8,
      center_oct: 6,
      center_tri: 24,
      big_wedge: 12,
      small_kite: 24,
      inner_tri: 24,
    });
    expect(banSum.byFace).toEqual({ U: 21, D: 21, F: 21, B: 21, R: 21, L: 21 });

    const totalStd = std.reduce((s, p) => s + p.poly.volume, 0);
    const totalBan = ban.reduce((s, p) => s + p.poly.volume, 0);
    expect(totalStd).toBeGreaterThan(5.7);
    expect(totalBan).toBeGreaterThan(totalStd);
    // Exterior sticker surface sum across all 6 faces of [-1, 1]^3 equals 24.0 for both variants
    const areaOf = (verts: readonly (readonly [number, number, number])[], n: readonly [number, number, number]) => {
      let ax = 0, ay = 0, az = 0;
      for (let i = 1; i + 1 < verts.length; i++) {
        const ux = verts[i][0] - verts[0][0], uy = verts[i][1] - verts[0][1], uz = verts[i][2] - verts[0][2];
        const vx = verts[i + 1][0] - verts[0][0], vy = verts[i + 1][1] - verts[0][1], vz = verts[i + 1][2] - verts[0][2];
        ax += uy * vz - uz * vy;
        ay += uz * vx - ux * vz;
        az += ux * vy - uy * vx;
      }
      return 0.5 * (ax * n[0] + ay * n[1] + az * n[2]);
    };
    const stdArea = std.reduce((s, p) => s + p.stickers.reduce((a, st) => a + areaOf(st.verts, st.normal), 0), 0);
    const banArea = ban.reduce((s, p) => s + p.stickers.reduce((a, st) => a + areaOf(st.verts, st.normal), 0), 0);
    expect(stdArea).toBeCloseTo(24, 9);
    expect(banArea).toBeCloseTo(24, 9);
  });

  it('allows all 45° and 90° moves from solved on standard Sun Cube and enforces straddling rules', () => {
    const st = SunState.solved('standard');
    expect(st.isSolved()).toBe(true);
    expect(st.isCube()).toBe(true);
    expect(st.legalMoves().length).toBe(30); // 6 faces * [1, -1, 2, -2, 4]

    // F+ exits cube shape; orthogonal 90° turns remain legal because D1 = sqrt(2) - 1!
    expect(st.apply({ face: 'F', steps: 1 })).not.toBeNull();
    expect(st.isCube()).toBe(false);
    expect(st.maxExtent()).toBeCloseTo(Math.SQRT2, 3);
    expect(st.checkTurn('R', 2).ok).toBe(true);
    expect(st.checkTurn('U', 2).ok).toBe(true);

    // After F+ U+ R2 (carrying 45°-rotated pieces across an orthogonal cut), a face straddles
    const jum = SunState.solved('standard');
    expect(jum.apply({ face: 'F', steps: 1 })).not.toBeNull();
    expect(jum.apply({ face: 'U', steps: 1 })).not.toBeNull();
    expect(jum.apply({ face: 'R', steps: 4 })).not.toBeNull();
    const blocked = FACE_ORDER.find((f) => !jum.checkTurn(f, 2).ok);
    expect(blocked).toBeDefined();
    expect(jum.checkTurn(blocked!, 2).reason).toBe('straddle');

    // Commutator (F+ R F- R)^9 restores cube shape cleanly with 10 displaced pieces
    const comm = SunState.solved('standard');
    for (let k = 0; k < 9; k++) applySeq(comm, COMMUTATOR_FR);
    expect(comm.isCube()).toBe(true);
    expect(comm.displacedCount()).toBe(10);
  });

  it('models selective bandaging accurately on Bandaged Sun Cube', () => {
    const plus = SunState.solved('bandaged');
    expect(plus.apply({ face: 'F', steps: 1 })).not.toBeNull();
    // F+ aligns cuts along +/-Y (U, D) while locking +/-X (R, L)
    expect(plus.checkTurn('U', 2).ok).toBe(true);
    expect(plus.checkTurn('D', 2).ok).toBe(true);
    expect(plus.checkTurn('R', 2).ok).toBe(false);
    expect(plus.checkTurn('L', 2).ok).toBe(false);
    expect(plus.checkTurn('F', -1).ok).toBe(true);
    expect(plus.checkTurn('B', 1).ok).toBe(true);

    const minus = SunState.solved('bandaged');
    expect(minus.apply({ face: 'F', steps: -1 })).not.toBeNull();
    // F- aligns cuts along +/-X (R, L) while locking +/-Y (U, D)
    expect(minus.checkTurn('R', 2).ok).toBe(true);
    expect(minus.checkTurn('L', 2).ok).toBe(true);
    expect(minus.checkTurn('U', 2).ok).toBe(false);
    expect(minus.checkTurn('D', 2).ok).toBe(false);
  });

  it('executes verified Sun Cube algorithms and returns cleanly on inversion', () => {
    const cubePreservingStd = [SUN_PATTERN, CENTER_TRI_CYCLE, KITE_CYCLE_R, KITE_CYCLE_L];
    for (const alg of cubePreservingStd) {
      const st = SunState.solved('standard');
      applySeq(st, alg);
      expect(st.isSolved()).toBe(false);
      expect(st.isCube()).toBe(true);
      applySeq(st, invertAlgorithm(alg));
      expect(st.isSolved()).toBe(true);
    }

    for (const alg of [OUTER_JUMBLE, JUMBLE_CROSS, JUMBLE_FLIP]) {
      const st = SunState.solved('standard');
      applySeq(st, alg);
      expect(st.isSolved()).toBe(false);
      applySeq(st, invertAlgorithm(alg));
      expect(st.isSolved()).toBe(true);
    }

    for (const alg of [BANDAGED_SUN_UD, BANDAGED_SUN_RL, BANDAGED_ORBIT_MIX]) {
      const st = SunState.solved('bandaged');
      applySeq(st, alg);
      expect(st.isSolved()).toBe(false);
      expect(st.isCube()).toBe(true);
      expect(st.displacedCount()).toBeGreaterThan(0);
      applySeq(st, invertAlgorithm(alg));
      expect(st.isSolved()).toBe(true);
    }

    for (const alg of [BANDAGED_SHIFT_U, BANDAGED_SHIFT_R]) {
      const st = SunState.solved('bandaged');
      applySeq(st, alg);
      expect(st.isCube()).toBe(false);
      applySeq(st, invertAlgorithm(alg));
      expect(st.isSolved()).toBe(true);
    }
  });

  it('generates deterministic, legal, invertible scrambles for both variants', () => {
    for (const variant of ['standard', 'bandaged'] as const) {
      for (const opts of [CUBE_SUN_SCRAMBLE, DEFAULT_SUN_SCRAMBLE]) {
        const a = generateSunScramble(variant, 42, opts);
        const b = generateSunScramble(variant, 42, opts);
        expect(formatAlgorithm(a.moves)).toBe(formatAlgorithm(b.moves));
        expect(a.moves.length).toBeGreaterThan(10);
        expect(a.state.isSolved()).toBe(false);
        if (opts.shapeShifts === 0 && opts.freeJumbles === 0) {
          expect(a.state.isCube()).toBe(true);
        }

        const replay = SunState.solved(variant);
        applySeq(replay, a.moves);
        applySeq(replay, invertAlgorithm(a.moves));
        expect(replay.isSolved()).toBe(true);
      }
    }

    for (const f of FACE_ORDER) {
      const len = Math.hypot(...FACES[f].normal);
      expect(len).toBeCloseTo(1, 12);
    }
  });
});
