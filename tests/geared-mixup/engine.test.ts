import { describe, expect, it } from 'vitest';
import { FACES, RADIAL_SLOTS } from '../../src/geared-mixup/geometry';
import { PIECES } from '../../src/geared-mixup/model';
import { formatSequence, invertMove, parseAlgorithm } from '../../src/geared-mixup/notation';
import { generateScramble } from '../../src/geared-mixup/scramble';
import { GearedMixupState } from '../../src/geared-mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

function runAlg(alg: string): GearedMixupState {
  const p = parseAlgorithm(alg);
  expect(p.ok, alg).toBe(true);
  if (!p.ok) throw new Error(p.error);
  return GearedMixupState.solved().applyAll(p.moves);
}

describe('Meffert\'s Mixup Gear Cube — exact 16:4 kinematics, orders & RedKB physical algorithms', () => {
  it('has 26 pieces (8 corners with 6 stickers each, 6 centres with 1, 12 edges with 2 = 78 stickers)', () => {
    expect(PIECES).toHaveLength(26);
    const corners = PIECES.filter((p) => p.kind === 'corner');
    const centres = PIECES.filter((p) => p.kind === 'centre');
    const edges = PIECES.filter((p) => p.kind === 'edge');
    expect(corners).toHaveLength(8);
    expect(centres).toHaveLength(6);
    expect(edges).toHaveLength(12);
    const totalStickers = PIECES.reduce((acc, p) => acc + p.colors.length, 0);
    expect(totalStickers).toBe(78);
  });

  it('every 90° face turn has exact order 8, U4 restores cube shape, U2 != U2\', and U D\' is whole-cube y', () => {
    for (const f of FACES) {
      const st = GearedMixupState.solved();
      for (let k = 1; k < 8; k++) {
        st.apply({ face: f, amount: 1 });
        expect(st.isExactIdentity(), `${f}^${k}`).toBe(false);
        if (k % 2 === 1) {
          expect(st.isCubeShape(), `${f}^${k} shape-shifted`).toBe(false);
          expect(st.shapeReport().edgesProud).toBe(4);
          expect(st.shapeReport().centresSunk).toBe(4);
        } else {
          expect(st.isCubeShape(), `${f}^${k} flush`).toBe(true);
        }
      }
      st.apply({ face: f, amount: 1 });
      expect(st.isExactIdentity()).toBe(true);
      expect(st.isSolved()).toBe(true);
    }

    const u2 = GearedMixupState.solved().applyAll([{ face: 'U', amount: 2 }]);
    const u2p = GearedMixupState.solved().applyAll([{ face: 'U', amount: -2 }]);
    expect(u2.equals(u2p)).toBe(false);

    // U D' = exact whole-cube rotation y (cube shape, visually solved!)
    const udPrime = GearedMixupState.solved().applyAll([
      { face: 'U', amount: 1 },
      { face: 'D', amount: -1 },
    ]);
    expect(udPrime.isCubeShape()).toBe(true);
    expect(udPrime.isSolved()).toBe(true);
  });

  it('matches RedKB\'s verified physical solve algorithms (confirming exact 16:4 +180° gear spin)', () => {
    const slotName = (s: number) => RADIAL_SLOTS[s].name;
    const edgeChanges = (st: GearedMixupState) =>
      PIECES.filter((p) => p.kind === 'edge' && (st.slot[p.id] !== p.home || st.ori[p.id] !== 0)).map((p) => ({
        from: p.name,
        to: slotName(st.slot[p.id]),
        k: st.ori[p.id],
      }));
    const centreChanges = (st: GearedMixupState) =>
      PIECES.filter((p) => p.kind === 'centre' && (st.slot[p.id] !== p.home || st.ori[p.id] !== 0)).map((p) => ({
        from: p.name,
        to: slotName(st.slot[p.id]),
        k: st.ori[p.id],
      }));

    // Alg 1: (R4 U R4 U')3 — swaps F<->B centres & FR<->BL edges, rotates U/D centres ±90°, fixes all corners!
    const a1 = runAlg("(R4 U R4 U')3");
    expect(a1.isCubeShape()).toBe(true);
    for (const p of PIECES.filter((x) => x.kind === 'corner')) {
      expect(a1.ori[p.id], `corner ${p.name}`).toBe(p.homeOri);
    }
    expect(centreChanges(a1)).toEqual([
      { from: 'U', to: 'U', k: 3 },
      { from: 'D', to: 'D', k: 1 },
      { from: 'F', to: 'B', k: 0 },
      { from: 'B', to: 'F', k: 0 },
    ]);
    expect(edgeChanges(a1)).toEqual([
      { from: 'FR', to: 'BL', k: 2 },
      { from: 'BL', to: 'FR', k: 2 },
    ]);

    // Alg 3: (R2 U2)3 — flips all 4 edges on F and all 4 edges on B by 180° (fails if spin is odd!)
    const a3 = runAlg('(R2 U2)3');
    expect(a3.isCubeShape()).toBe(true);
    expect(edgeChanges(a3).map((e) => e.from).sort()).toEqual(['BL', 'BR', 'DB', 'DF', 'FL', 'FR', 'UB', 'UF']);
    for (const e of edgeChanges(a3)) {
      expect(e.to).toBe(e.from);
      expect(e.k).toBe(2);
    }

    // Alg 4: (R2 U2)3 U (R2 U2)3 U' — flips the 4 edges on U in place!
    const a4 = runAlg("(R2 U2)3 U (R2 U2)3 U'");
    expect(a4.isCubeShape()).toBe(true);
    expect(edgeChanges(a4).map((e) => e.from).sort()).toEqual(['UB', 'UF', 'UL', 'UR']);
    for (const e of edgeChanges(a4)) expect(e.k).toBe(2);

    // Alg 5: F (R2 U2 F2)4 F' — flips only UR and DL edges!
    const a5 = runAlg("F (R2 U2 F2)4 F'");
    expect(a5.isCubeShape()).toBe(true);
    expect(edgeChanges(a5)).toEqual([
      { from: 'UR', to: 'UR', k: 2 },
      { from: 'DL', to: 'DL', k: 2 },
    ]);

    // Alg 6: (R U)105 — flips all 11 edges except DL!
    const a6 = runAlg('(R U)105');
    expect(a6.isCubeShape()).toBe(true);
    const flipped = edgeChanges(a6);
    expect(flipped).toHaveLength(11);
    expect(flipped.some((e) => e.from === 'DL')).toBe(false);
    for (const e of flipped) {
      expect(e.to).toBe(e.from);
      expect(e.k).toBe(2);
    }
  });

  it('U R rotates an edge 90° in an edge slot (classic Geared Mixup shape-shift)', () => {
    const st = GearedMixupState.solved().applyAll([
      { face: 'U', amount: 1 },
      { face: 'R', amount: 1 },
    ]);
    expect(st.isCubeShape()).toBe(false);
    expect(st.shapeReport().edgesRotated).toBeGreaterThan(0);
  });

  it('parses notation, scrambles deterministically, and exact inverse returns to identity', () => {
    const moves = generateScramble(mulberry32(2010));
    const txt = formatSequence(moves);
    const parsed = parseAlgorithm(txt);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const st = GearedMixupState.solved().applyAll(parsed.moves);
    expect(st.isSolved()).toBe(false);
    st.applyAll(parsed.moves.slice().reverse().map(invertMove));
    expect(st.isExactIdentity()).toBe(true);
  });
});
