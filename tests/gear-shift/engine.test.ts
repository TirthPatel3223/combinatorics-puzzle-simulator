import { describe, expect, it } from 'vitest';
import { FACES } from '../../src/gear-shift/geometry';
import { formatMove, formatSequence, invertMove, parseAlgorithm } from '../../src/gear-shift/notation';
import { generateScramble } from '../../src/gear-shift/scramble';
import { GearShiftState } from '../../src/gear-shift/state';
import { mulberry32 } from '../../src/puzzle/moves';

function parse(s: string) {
  const r = parseAlgorithm(s);
  if (!r.ok) throw new Error(r.error);
  return r.moves;
}

describe('Gear Shift engine', () => {
  it('starts solved with 8 aligned corners and even large-gear parity', () => {
    const s = GearShiftState.solved();
    expect(s.isSolved()).toBe(true);
    expect(s.alignedCorners()).toBe(8);
    expect(s.largeParity()).toBe(0);
  });

  it('has exact order 40 = lcm(8, 5) per face and coupled spin G', () => {
    for (const target of [...FACES, 'G' as const]) {
      let s = GearShiftState.solved();
      let order = 0;
      for (let i = 1; i <= 80; i++) {
        s = s.apply({ target, amount: 1 });
        if (s.isSolved()) {
          order = i;
          break;
        }
      }
      expect(order).toBe(40);
    }
  });

  it('is strictly abelian (all moves commute) and opposite faces sum to G', () => {
    const a = GearShiftState.solved().applySequence(parse('U R2 F\' L3'));
    const b = GearShiftState.solved().applySequence(parse('L3 F\' R2 U'));
    expect(a.equals(b)).toBe(true);

    const g = GearShiftState.solved().apply({ target: 'G', amount: 1 });
    expect(GearShiftState.solved().applySequence(parse('U D')).equals(g)).toBe(true);
    expect(GearShiftState.solved().applySequence(parse('F B')).equals(g)).toBe(true);
    expect(GearShiftState.solved().applySequence(parse('R L')).equals(g)).toBe(true);
  });

  it('supports classic U5 (large only), U8 (small only) and single-small-corner CRT isolation', () => {
    // U5 leaves all 4 small corners untouched and moves only U's 2 large corners
    const u5 = GearShiftState.solved().applySequence(parse('U5'));
    expect(u5.ori.slice(4)).toEqual([0, 0, 0, 0]);
    expect(u5.ori[0]).toBe(5);
    expect(u5.ori[1]).toBe(5);
    expect(u5.ori[2]).toBe(0);
    expect(u5.ori[3]).toBe(0);

    // U8 leaves all 4 large corners untouched and moves only U's 2 small corners
    const u8 = GearShiftState.solved().applySequence(parse('U8'));
    expect(u8.ori.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(u8.ori[4]).toBe(2); // -8 mod 5 = 2
    expect(u8.ori[5]).toBe(2);
    expect(u8.ori[6]).toBe(0);
    expect(u8.ori[7]).toBe(0);

    // Chinese Remainder Theorem single-corner isolation: 8 * (F + L - D) shifts ONLY UFL (index 4)!
    const iso = GearShiftState.solved().applySequence(parse("(F L D')8"));
    expect(iso.ori.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(iso.ori[4]).toBe(4); // -16 mod 5 = 4 (-1)
    expect(iso.ori[5]).toBe(0);
    expect(iso.ori[6]).toBe(0);
    expect(iso.ori[7]).toBe(0);
  });

  it('preserves the exact large-gear parity invariant (sum mod 2 === 0 -> 1,280,000 states)', () => {
    const rng = mulberry32(42);
    for (let trial = 0; trial < 100; trial++) {
      const seq = generateScramble(16, rng);
      const s = GearShiftState.solved().applySequence(seq);
      expect(s.largeParity()).toBe(0);
      // Every move sequence is cleanly invertible
      const back = s.applySequence([...seq].reverse().map(invertMove));
      expect(back.isSolved()).toBe(true);
    }
  });

  it('parses and formats notation cleanly including repeats and inverses', () => {
    const moves = parse("(U5 R')2 G3'");
    expect(formatSequence(moves)).toBe("U5 R' U5 R' G3'");
    expect(formatMove(invertMove({ target: 'U', amount: 5 }))).toBe("U5'");
    expect(parseAlgorithm('X2').ok).toBe(false);
  });
});
