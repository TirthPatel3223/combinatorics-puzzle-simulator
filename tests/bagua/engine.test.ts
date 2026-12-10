import { describe, expect, it } from 'vitest';
import { FACE_ORDER } from '../../src/bagua/config';
import { invertAlgorithm, parseAlgorithm } from '../../src/bagua/notation';
import { BAGUA_PIECES } from '../../src/bagua/pieces';
import {
  CUBE_BAGUA_SCRAMBLE,
  THIN_BAR_SPLIT,
  generateBaguaScramble,
  generateScramble,
} from '../../src/bagua/scramble';
import { BaguaState } from '../../src/bagua/state';

describe('DaYan Bagua Cube geometry and kinematics', () => {
  it('builds the exact 146 pieces and 198 stickers (33 per face)', () => {
    expect(BAGUA_PIECES).toHaveLength(146);

    const byKind = new Map<string, number>();
    const perFace = new Map<string, number>();
    let totalStickers = 0;

    for (const p of BAGUA_PIECES) {
      byKind.set(p.kind, (byKind.get(p.kind) ?? 0) + 1);
      totalStickers += p.stickers.length;
      for (const s of p.stickers) {
        perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
      }
    }

    expect(Object.fromEntries(byKind)).toEqual({
      corner: 8,
      center_oct: 6,
      center_tri: 24,
      outer_tri: 12,
      thin_bar: 24,
      kite: 48,
      inner_tri: 24,
    });

    expect(totalStickers).toBe(198);
    for (const f of FACE_ORDER) {
      expect(perFace.get(f)).toBe(33);
    }
  });

  it('starts solved and returns to solved after 8x45° or 4x90° or 2x180° turns', () => {
    const s = BaguaState.solved();
    expect(s.isSolved()).toBe(true);
    expect(s.isCube()).toBe(true);

    for (let i = 0; i < 8; i++) {
      expect(s.apply({ face: 'U', steps: 1 })).not.toBeNull();
    }
    expect(s.isSolved()).toBe(true);
    expect(s.displacedCount()).toBe(0);

    for (let i = 0; i < 4; i++) expect(s.apply({ face: 'F', steps: 2 })).not.toBeNull();
    expect(s.isSolved()).toBe(true);

    expect(s.apply({ face: 'R', steps: 4 })).not.toBeNull();
    expect(s.isSolved()).toBe(false);
    expect(s.apply({ face: 'R', steps: 4 })).not.toBeNull();
    expect(s.isSolved()).toBe(true);
  });

  it('shape-shifts on U+ and bandages intersecting turns while allowing orthogonal/parallel cuts', () => {
    const s = BaguaState.solved();
    expect(s.apply({ face: 'U', steps: 1 })).not.toBeNull();
    expect(s.isCube()).toBe(false);
    expect(s.maxExtent()).toBeCloseTo(Math.SQRT2, 4);

    // Turning U by 45° leaves the U cut aligned with R/L/F/B cuts along ±D1 so R+ can engage,
    // after which U and B straddle cuts and become bandaged!
    expect(s.checkTurn('U', 1).ok).toBe(true);
    expect(s.checkTurn('D', 1).ok).toBe(true);
    expect(s.apply({ face: 'R', steps: 1 })).not.toBeNull();
    expect(s.checkTurn('U', 1).ok).toBe(false);
    expect(s.checkTurn('B', 2).ok).toBe(false);

    // Opposite/parallel moves still work and inverting returns to solved.
    expect(s.apply({ face: 'R', steps: -1 })).not.toBeNull();
    expect(s.apply({ face: 'U', steps: -1 })).not.toBeNull();
    expect(s.isSolved()).toBe(true);
    expect(s.isCube()).toBe(true);
  });

  it('executes verified community algorithms cleanly and returns to cube shape', () => {
    const algs: readonly [string, string, number][] = [
      ['Center tri 3-cycle', "U+ L' U- F2 L' U L F2 U+ L U-", 45],
      [
        'Kite 3-cycle R + R2',
        'U+ R2 U+ R2 U- R2 R- L+ D2 R+ L- R2 U+ R2 U- R2 U- R2 R- L+ D2 R+ L- R2',
        6,
      ],
      [
        'Kite 3-cycle L + L2',
        'U- L2 U- L2 U+ L2 R- L+ D2 R+ L- L2 U- L2 U+ L2 U+ L2 R- L+ D2 R+ L- L2',
        6,
      ],
      ['Sun thin-bar / center-tri split', 'F+ B- R2 L2 U2 D2 F- B+ R2 L2 U2 D2 F2 B2', 90],
      ['Adj corner swap', "R2 U R2 U' R2 U' D R2 U' R2 U R2", 70],
    ];

    expect(THIN_BAR_SPLIT.length).toBe(14);

    for (const [name, seq, expectedDisplaced] of algs) {
      const s = BaguaState.solved();
      const moves = parseAlgorithm(seq);
      for (let i = 0; i < moves.length; i++) {
        const res = s.apply(moves[i]);
        expect(res, `${name} blocked at move #${i}`).not.toBeNull();
      }
      expect(s.isCube(), `${name} failed to return to cube shape`).toBe(true);
      expect(s.displacedCount(), `${name} unexpected changed count`).toBe(expectedDisplaced);

      // Applying the exact inverse returns to solved.
      for (const mv of invertAlgorithm(moves)) {
        expect(s.apply(mv)).not.toBeNull();
      }
      expect(s.isSolved(), `${name} did not invert to solved`).toBe(true);
    }
  });

  it('generates deterministic algorithm-based scrambles that mix sub-piece orbits and invert to solved', () => {
    const a = generateBaguaScramble(12345);
    const b = generateBaguaScramble(12345);
    expect(a.moves).toEqual(b.moves);
    expect(a.text).toBe(b.text);
    expect(a.text).toMatch(/\(/);
    expect(a.state.isSolved()).toBe(false);
    expect(a.state.isCube()).toBe(false);

    // Replay directly from the formatted text.
    const replayed = BaguaState.solved();
    for (const m of parseAlgorithm(a.text)) {
      expect(replayed.apply(m)).not.toBeNull();
    }
    expect(replayed.isCube()).toBe(false);

    // Verify all sub-piece kinds split away from their home clusters.
    const cubeScr = generateBaguaScramble(12345, CUBE_BAGUA_SCRAMBLE);
    expect(cubeScr.state.isCube()).toBe(true);
    let splitThinBars = 0;
    let splitKites = 0;
    let splitCenterTris = 0;
    for (let e = 0; e < 12; e++) {
      const base = 38 + e * 9;
      const ot = cubeScr.state.orientationIndex(base + 2);
      if (cubeScr.state.orientationIndex(base) !== ot) splitThinBars++;
      if (cubeScr.state.orientationIndex(base + 1) !== ot) splitThinBars++;
      for (let k = 3; k < 7; k++) {
        if (cubeScr.state.orientationIndex(base + k) !== ot) splitKites++;
      }
    }
    for (let f = 0; f < 6; f++) {
      const octIdx = 8 + f * 5;
      const octO = cubeScr.state.orientationIndex(octIdx);
      for (let t = 1; t <= 4; t++) {
        if (cubeScr.state.orientationIndex(octIdx + t) !== octO) splitCenterTris++;
      }
    }
    expect(splitThinBars).toBeGreaterThanOrEqual(12);
    expect(splitKites).toBeGreaterThanOrEqual(20);
    expect(splitCenterTris).toBeGreaterThanOrEqual(8);

    // Invert back to solved.
    for (const m of invertAlgorithm(a.moves)) {
      expect(replayed.apply(m)).not.toBeNull();
    }
    expect(replayed.isSolved()).toBe(true);
    expect(replayed.isCube()).toBe(true);

    // Legacy slice wrapper remains deterministic.
    const scr24 = generateScramble(12345, 24);
    expect(scr24).toHaveLength(24);
    expect(scr24).toEqual(generateScramble(12345, 24));
  });

  it('keeps R unbandaged after deep multi-cycle jumbling sequence (center_tri 3D congruence)', () => {
    const seq =
      "F2 R2 B' L R' F R' F' U L' R U D U (D+ F2 D+ F2 D- F2 B+ F- U2 B- F+ F2 D+ F2 D- F2 D- F2 B+ F- U2 B- F+ F2) D2 B2 (R+ L- D2 U2 B2 F2 R- L+ D2 U2 B2 F2 R2 L2) L2 U2 (R+ L- U2 D2 F2 B2 R- L+ U2 D2 F2 B2 R2 L2) R2 L2 (R+ D' R- B2 D' R D B2 R+ D R-) F D' (U- B2 U- B2 U+ B2 F- B+ D2 F+ B- B2 U- B2 U+ B2 U+ B2 F- B+ D2 F+ B- B2) F2 B (B+ F- L2 R2 U2 D2 B- F+ L2 R2 U2 D2 B2 F2) L2 F' (B+ L2 B+ L2 B- L2 L- R+ F2 L+ R- L2 B+ L2 B- L2 B- L2 L- R+ F2 L+ R- L2) U' L' (R+ F' R- D2 F' R F D2 R+ F R-) D' F2 (F- L F+ U2 L F' L' U2 F- L' F+) U2 F2 (D+ F2 D+ F2 D- F2 F- B+ U2 F+ B- F2 D+ F2 D- F2 D- F2 F- B+ U2 F+ B- F2) R' L' (R+ D' R- B2 D' R D B2 R+ D R-) D' U2 (D2 B+ D2 F- D2 B+ D2 B- D2 B- F+ D2) (B- U2 F- D2 B+) F U L' B U' L- B' U";

    const s = BaguaState.solved();
    for (const mv of parseAlgorithm(seq)) {
      expect(s.apply(mv)).not.toBeNull();
    }
    expect(s.checkTurn('R', 2).ok).toBe(true);
    expect(s.apply({ face: 'R', steps: 2 })).not.toBeNull();
  });
});
