import { describe, expect, it } from 'vitest';
import type { BramVariant } from '../../src/bram-gear2/config';
import { verifyHomeOris } from '../../src/bram-gear2/geometry';
import { formatSequence, invertMove, parseAlgorithm } from '../../src/bram-gear2/notation';
import { generateScramble } from '../../src/bram-gear2/scramble';
import { BramGear2State } from '../../src/bram-gear2/state';
import { mulberry32 } from '../../src/puzzle/moves';

function parse(s: string) {
  const r = parseAlgorithm(s);
  if (!r.ok) throw new Error(r.error);
  return r.moves;
}

describe('Bram & Oskar Gear 2x2 / Plus engine', () => {
  it('has valid corner home orientations', () => {
    expect(() => verifyHomeOris()).not.toThrow();
  });

  for (const variant of ['original', 'plus'] as const satisfies readonly BramVariant[]) {
    describe(`variant: ${variant}`, () => {
      it('has exact face move orders (U^56 on 7T original, U^24 on 6T plus; side flips order 2)', () => {
        const expectedUOrder = variant === 'original' ? 56 : 24;
        for (const face of ['U', 'D'] as const) {
          let s = BramGear2State.solved(variant);
          let order = 0;
          for (let i = 1; i <= 120; i++) {
            s = s.apply({ face, amount: 1 });
            if (s.isSolved()) {
              order = i;
              break;
            }
          }
          expect(order).toBe(expectedUOrder);
        }
        for (const face of ['R', 'L', 'F', 'B'] as const) {
          const s1 = BramGear2State.solved(variant).apply({ face, amount: 2 });
          expect(s1.isSolved()).toBe(false);
          expect(s1.apply({ face, amount: 2 }).isSolved()).toBe(true);
        }
      });

      it('treats whole-cube D4 rigid rotations (U D\', R2 L2, F2 B2) as solved', () => {
        expect(BramGear2State.solved(variant).applySequence(parse("U D'")).isSolved()).toBe(true);
        expect(BramGear2State.solved(variant).applySequence(parse('R2 L2')).isSolved()).toBe(true);
        expect(BramGear2State.solved(variant).applySequence(parse('F2 B2')).isSolved()).toBe(true);
        expect(BramGear2State.solved(variant).applySequence(parse("U D' R2 L2")).isSolved()).toBe(true);
      });

      it('matches verified community gear-cycle algorithms while preserving all 8 corners', () => {
        // 1. (R2 U2)3 swaps each equatorial gear with its adjacent-face neighbor!
        const s1 = BramGear2State.solved(variant).applySequence(parse('(R2 U2)3'));
        expect(s1.cornerAtSlot()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        expect(s1.gearAtSlot()).toEqual([7, 2, 1, 4, 3, 6, 5, 0]);

        // 2. R2 U R2 U R2 U2 R2 U2 R2 U R2 U' R2 swaps front 2 gears with side gears & cycles back/side
        const s2 = BramGear2State.solved(variant).applySequence(
          parse("R2 U R2 U R2 U2 R2 U2 R2 U R2 U' R2"),
        );
        expect(s2.cornerAtSlot()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        expect(s2.gearAtSlot()).toEqual([7, 2, 1, 6, 5, 4, 3, 0]);
      });

      it('tracks exact beltPhase parity and spin increments across U/D and R2/F2 moves', () => {
        const solved = BramGear2State.solved(variant);
        expect(solved.beltPhase).toBe(0);
        const afterU = solved.apply({ face: 'U', amount: 1 });
        expect(afterU.beltPhase).toBe(1);
        expect(afterU.apply({ face: 'R', amount: 2 }).beltPhase).toBe(1);
        expect(afterU.apply({ face: 'D', amount: 1 }).beltPhase).toBe(0);
        // Check exact +5 half-tooth spin on FL (piece 0: starts spin=0 -> spin=5 after U CW)
        expect(afterU.gears[0]!.spin).toBe(5);
        // On Plus (20:6), odd slots start at 6 (180°); after U CW, FR (piece 1) moves to FL (slot 0) with spin 11
        if (variant === 'plus') {
          expect(afterU.gears[1]!.slot).toBe(0);
          expect(afterU.gears[1]!.spin).toBe(11);
        } else {
          // On Original (20:7), odd slots start at 7 (180°); after U CW, FR (piece 1) moves to FL (slot 0) with spin 12
          expect(afterU.gears[1]!.slot).toBe(0);
          expect(afterU.gears[1]!.spin).toBe(12);
        }
      });

      it('inverts random scrambles cleanly back to solved', () => {
        const rng = mulberry32(variant === 'original' ? 101 : 202);
        const seq = generateScramble(20, rng);
        const scrambled = BramGear2State.solved(variant).applySequence(seq);
        expect(scrambled.isSolved()).toBe(false);
        const solved = scrambled.applySequence([...seq].reverse().map(invertMove));
        expect(solved.isSolved()).toBe(true);
      });
    });
  }

  it('rejects illegal 90-degree side turns in algorithm parser', () => {
    expect(parseAlgorithm('R').ok).toBe(false);
    expect(parseAlgorithm('F\'').ok).toBe(false);
    expect(parseAlgorithm('L3').ok).toBe(false);
    const ok = parseAlgorithm("(R2 U')2 F2");
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(formatSequence(ok.moves)).toBe("R2 U' R2 U' F2");
  });
});
