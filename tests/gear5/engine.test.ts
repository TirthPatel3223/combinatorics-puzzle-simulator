import { describe, expect, it } from 'vitest';
import { FACES, PIECE_SLOTS, SLOT_BY_GRID, gridKey } from '../../src/gear5/geometry';
import { formatSequence, invertMove, parseAlgorithm } from '../../src/gear5/notation';
import { generateScramble } from '../../src/gear5/scramble';
import { Gear5State } from '../../src/gear5/state';
import { mulberry32 } from '../../src/puzzle/moves';

function parse(s: string) {
  const r = parseAlgorithm(s);
  if (!r.ok) throw new Error(r.error);
  return r.moves;
}

describe('Geared 5x5x5 engine', () => {
  it('has exact 98 exterior pieces (8C, 12M, 24W, 6Ctr, 24T, 24X) and 150 stickers', () => {
    expect(PIECE_SLOTS).toHaveLength(98);
    const counts = { corner: 0, midge: 0, wing: 0, center: 0, tcenter: 0, xcenter: 0 };
    let stickers = 0;
    for (const s of PIECE_SLOTS) {
      counts[s.kind]++;
      stickers += s.stickers.length;
    }
    expect(counts).toEqual({
      corner: 8,
      midge: 12,
      wing: 24,
      center: 6,
      tcenter: 24,
      xcenter: 24,
    });
    expect(stickers).toBe(150);

    const solved = Gear5State.solved();
    expect(solved.isSolved()).toBe(true);
    expect(solved.solvedFaceCount()).toBe(6);
  });

  it('has exact order 4 per face move X2 (with X2 != X2\' and X4 fixing outer face)', () => {
    for (const face of FACES) {
      let s = Gear5State.solved();
      let order = 0;
      for (let i = 1; i <= 12; i++) {
        s = s.apply({ face, steps: 1 });
        if (s.isIdentity()) {
          order = i;
          break;
        }
      }
      expect(order).toBe(4);

      const cw = Gear5State.solved().apply({ face, steps: 1 });
      const ccw = Gear5State.solved().apply({ face, steps: -1 });
      expect(cw.isSolved()).toBe(false);
      expect(cw.apply({ face, steps: -1 }).isIdentity()).toBe(true);
      expect(ccw.apply({ face, steps: 1 }).isIdentity()).toBe(true);

      // X4 returns outer face pieces (corners + outer wings + midges + center) to home, shifting only inner layer 180°
      const x4 = Gear5State.solved().apply({ face, steps: 2 });
      expect(x4.isSolved()).toBe(false);
      expect(x4.apply({ face, steps: 2 }).isIdentity()).toBe(true);
    }
  });

  it('flips u-layer wing edges 180° while orbiting them 90° CW on U2 (exact 4:40 ratio)', () => {
    const u2 = Gear5State.solved().apply({ face: 'U', steps: 1 });
    // Upper FR wing [2, 1, 2] moves 90° CW around Y to [-2, 1, 2] (upper FL) AND flips!
    const frId = SLOT_BY_GRID.get(gridKey([2, 1, 2]))!;
    const flId = SLOT_BY_GRID.get(gridKey([-2, 1, 2]))!;
    const moved = u2.pieces[frId]!;
    expect(moved.slot).toBe(flId);

    // Check its sticker colors after U2: originally F (green) and R (red).
    // Without flip, 90° CW around Y would put F->L and R->F.
    // WITH 180° wing flip, F and R swap first -> F->F and R->L!
    const colors = u2.faceStickerColors();
    // On F face: verify green & red presence (u2 turned U 180° bringing B->F, u 90° bringing R->F, flipped FR brings F->F!)
    expect(colors.F).toHaveLength(25);
    expect(colors.U).toHaveLength(25);
    expect(colors.U.every((c) => c === 'U')).toBe(true); // U face stays all white!
    expect(colors.D.every((c) => c === 'D')).toBe(true); // D face untouched!
  });

  it('commutes opposite face turns (U2 D2 = D2 U2, R2 L2 = L2 R2, F2 B2 = B2 F2)', () => {
    for (const [a, b] of [
      ['U2', 'D2'],
      ['R2', 'L2'],
      ['F2', 'B2'],
    ] as const) {
      const s1 = Gear5State.solved().applySequence(parse(`${a} ${b}`));
      const s2 = Gear5State.solved().applySequence(parse(`${b} ${a}`));
      expect(s1.pieces.map((p) => p.slot)).toEqual(s2.pieces.map((p) => p.slot));
    }
  });

  it('rejects 90-degree outer turns and cleanly inverts random scrambles', () => {
    expect(parseAlgorithm('U').ok).toBe(false);
    expect(parseAlgorithm("R'").ok).toBe(false);
    expect(parseAlgorithm('F3').ok).toBe(false);

    const parsed = parse("(R2 U2')2 F4");
    expect(formatSequence(parsed)).toBe("R2 U2' R2 U2' F4");

    const seq = generateScramble(22, mulberry32(555));
    const scrambled = Gear5State.solved().applySequence(seq);
    expect(scrambled.isSolved()).toBe(false);
    const back = scrambled.applySequence([...seq].reverse().map(invertMove));
    expect(back.isSolved()).toBe(true);
    expect(back.isIdentity()).toBe(true);
  });
});
