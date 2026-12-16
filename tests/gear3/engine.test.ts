import { describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { CUBE_GROUP, FACES } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { EDGE_RADIAL_FLIP_ORI } from '../../src/gear3/moves';
import { formatSequence, invertMove, parseAlgorithm } from '../../src/gear3/notation';
import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { mulberry32 } from '../../src/puzzle/moves';

describe('Gear 3×3 engine — exact group kinematics & 41,472 state-space proof (fixture: Gear Ball)', () => {
  const model = buildGear3Model(getGear3Spec('gear-ball'));

  it('has 26 logical pieces (8 corners, 6 centres, 12 geared edges) and 180°-only moves', () => {
    expect(model.pieces).toHaveLength(26);
    expect(model.corners).toHaveLength(8);
    expect(model.centres).toHaveLength(6);
    expect(model.edges).toHaveLength(12);
    expect(model.edges.every((e) => e.geared)).toBe(true);
    for (const f of FACES) expect(model.faceAllowsQuarter[f]).toBe(false);
  });

  it('every 180° face turn has exact order 12, R2 != R2\', and R2 L2\' is whole-cube x2', () => {
    for (const f of FACES) {
      const st = Gear3State.solved(model);
      for (let k = 1; k < 12; k++) {
        st.apply({ face: f, amount: 2 });
        expect(st.isExactIdentity(), `${f}2^${k}`).toBe(false);
        if (k % 3 === 0) expect(st.isFlatShape(), `${f}2^${k} flat`).toBe(true);
        else expect(st.isFlatShape(), `${f}2^${k} tilted`).toBe(false);
      }
      st.apply({ face: f, amount: 2 });
      expect(st.isExactIdentity(), `${f}2^12 identity`).toBe(true);
      expect(st.isSolved()).toBe(true);
    }

    const r2 = Gear3State.solved(model);
    r2.apply({ face: 'R', amount: 2 });
    const r2p = Gear3State.solved(model);
    r2p.apply({ face: 'R', amount: -2 });
    expect(r2.equals(r2p)).toBe(false);

    r2.apply({ face: 'R', amount: -2 });
    expect(r2.isExactIdentity()).toBe(true);

    // Opposite-face turns R2 followed by L2' perform an exact whole-cube rotation x2 (zero gear spin!).
    const whole = Gear3State.solved(model);
    whole.applyAll([
      { face: 'R', amount: 2 },
      { face: 'L', amount: -2 },
    ]);
    expect(whole.isExactIdentity()).toBe(false);
    expect(whole.isFlatShape()).toBe(true);
    expect(whole.isSolved()).toBe(true);
    expect(Array.from(whole.spin).every((s) => s === 0)).toBe(true);
  });

  it("executes the classic opposite-edge swap (R4 U2 R4' U2') with order 2 and zero gear spin", () => {
    const parsed = parseAlgorithm("R4 U2 R4' U2'", model);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const st = Gear3State.solved(model);
    st.applyAll(parsed.moves);
    expect(st.isFlatShape()).toBe(true);
    expect(st.isSolved()).toBe(false);
    expect(Array.from(st.spin).every((s) => s === 0)).toBe(true);

    // R4 U2 R4' U2' swaps the 4 M-slice edges (UF <-> UB, DF <-> DB) and the 4 E-slice centres (F <-> B, L <-> R)
    // while leaving all 8 corners, U/D centres, and all 8 remaining edges completely solved with zero gear spin!
    expect(st.shapeReport().displacedPieces).toBe(8);

    // Order 2: applying a second time returns to exact solved identity!
    st.applyAll(parsed.moves);
    expect(st.isExactIdentity()).toBe(true);
  });

  it('rejects 90° quarter turns on geared faces and round-trips valid notation', () => {
    expect(parseAlgorithm('R', model).ok).toBe(false);
    expect(parseAlgorithm("U'", model).ok).toBe(false);
    expect(parseAlgorithm('R24', model).ok).toBe(false);

    const p = parseAlgorithm("(R4 U2 R4' U2')2", model);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.moves).toHaveLength(8);
    const st = Gear3State.solved(model).applyAll(p.moves);
    expect(st.isExactIdentity()).toBe(true);
  });

  it('reproduces the exact mathematical state counts of the Gear Cube: 41,472 visual & 165,888 with edge bases', () => {
    // Generators U2, U2', R2, R2', F2, F2' fix the DBL corner in place (removing whole-cube rotations):
    //  - 4! × (4×3)³ = 41,472 visual states (unstickered edge bases, Jaap's Puzzle Page).
    //  - 4! × (4×3)³ × 4 = 165,888 states when edge-base flips are distinguished!
    const gens = [
      { face: 'U' as const, amount: 2 },
      { face: 'U' as const, amount: -2 },
      { face: 'R' as const, amount: 2 },
      { face: 'R' as const, amount: -2 },
      { face: 'F' as const, amount: 2 },
      { face: 'F' as const, amount: -2 },
    ];
    const start = Gear3State.solved(model);
    const fullKey = (s: Gear3State): string => {
      let out = '';
      for (let i = 0; i < 8; i++) out += `${s.ori[i]},`;
      for (let i = 14; i < 26; i++) out += `${s.ori[i]}:${s.spin[i - 14]},`;
      return out;
    };
    const visualKey = (s: Gear3State): string => {
      let out = '';
      for (let i = 0; i < 8; i++) out += `${s.ori[i]},`;
      for (let i = 14; i < 26; i++) {
        const sp = s.spin[i - 14];
        const effOri = sp >= 3 ? CUBE_GROUP.mul(s.ori[i], EDGE_RADIAL_FLIP_ORI) : s.ori[i];
        out += `${effOri}:${sp % 3},`;
      }
      return out;
    };

    const seenFull = new Set<string>([fullKey(start)]);
    const seenVisual = new Set<string>([visualKey(start)]);
    const queue: Gear3State[] = [start];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const g of gens) {
        const nxt = cur.clone();
        nxt.apply(g);
        const kf = fullKey(nxt);
        if (!seenFull.has(kf)) {
          seenFull.add(kf);
          seenVisual.add(visualKey(nxt));
          queue.push(nxt);
        }
      }
    }
    expect(seenFull.size).toBe(165_888);
    expect(seenVisual.size).toBe(41_472);
  }, 15_000);

  it('scrambles deterministically and its exact inverse returns to solved', () => {
    const moves = generateGear3Scramble(model, mulberry32(42));
    const txt = formatSequence(moves, model);
    const reparsed = parseAlgorithm(txt, model);
    expect(reparsed.ok).toBe(true);
    if (!reparsed.ok) return;

    const st = Gear3State.solved(model).applyAll(reparsed.moves);
    expect(st.isSolved()).toBe(false);
    st.applyAll(reparsed.moves.slice().reverse().map(invertMove));
    expect(st.isExactIdentity()).toBe(true);
  });
});

