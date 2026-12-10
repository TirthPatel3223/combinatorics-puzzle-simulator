import { describe, expect, it } from 'vitest';
import {
  formatAlgorithm,
  formatMove,
  invertAlgorithm,
  parseAlgorithm,
  parseMove,
} from '../../src/bagua/notation';
import { invertMove } from '../../src/bagua/state';

describe('bagua notation', () => {
  it('parses and formats all move step variants', () => {
    const cases: readonly [string, string, number][] = [
      ['U+', 'U+', 1],
      ['U-', 'U-', -1],
      ['U', 'U', 2],
      ["U'", "U'", -2],
      ['Ui', "U'", -2],
      ['U3+', 'U3+', 3],
      ['U3-', 'U3-', -3],
      ['U2', 'U2', 4],
      ["F2'", 'F2', 4],
      ['r+', 'R+', 1],
    ];
    for (const [input, expectedFmt, expectedSteps] of cases) {
      const m = parseMove(input);
      expect(m).not.toBeNull();
      expect(m!.steps).toBe(expectedSteps);
      expect(formatMove(m!)).toBe(expectedFmt);
    }
  });

  it('rejects invalid tokens', () => {
    expect(parseMove('')).toBeNull();
    expect(parseMove('X+')).toBeNull();
    expect(parseMove('U4')).toBeNull();
    expect(() => parseAlgorithm('U+ bogus R')).toThrow();
  });

  it('round-trips and inverts algorithms cleanly', () => {
    const alg = parseAlgorithm("U- F U+ F' U- F' U+ F R2 U2");
    expect(formatAlgorithm(alg)).toBe("U- F U+ F' U- F' U+ F R2 U2");
    const inv = invertAlgorithm(alg);
    expect(formatAlgorithm(inv)).toBe("U2 R2 F' U- F U+ F U- F' U+");
    expect(invertMove({ face: 'D', steps: 4 })).toEqual({ face: 'D', steps: 4 });
  });
});
