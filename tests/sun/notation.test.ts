import { describe, expect, it } from 'vitest';
import {
  formatAlgorithm,
  formatMove,
  invertAlgorithm,
  parseAlgorithm,
  parseMove,
} from '../../src/sun/notation';
import { invertMove, normalizeSteps } from '../../src/sun/state';

describe('MF8 Sun Cube notation parser, formatter & step arithmetic', () => {
  it('normalizes signed 45° steps cleanly into {-3, -2, -1, 0, 1, 2, 3, 4}', () => {
    expect(normalizeSteps(0)).toBe(0);
    expect(normalizeSteps(8)).toBe(0);
    expect(normalizeSteps(-8)).toBe(0);
    expect(normalizeSteps(5)).toBe(-3);
    expect(normalizeSteps(-5)).toBe(3);
    expect(normalizeSteps(6)).toBe(-2);
    expect(normalizeSteps(-4)).toBe(4);
  });

  it('parses and formats all single-turn tokens faithfully', () => {
    const samples: Array<[string, string, number]> = [
      ['U+', 'U+', 1],
      ['u-', 'U-', -1],
      ['R', 'R', 2],
      ["R'", "R'", -2],
      ['Ri', "R'", -2],
      ['F3+', 'F3+', 3],
      ['L3-', 'L3-', -3],
      ['D2', 'D2', 4],
      ["B2'", 'B2', 4],
    ];
    for (const [raw, canonical, steps] of samples) {
      const mv = parseMove(raw);
      expect(mv).not.toBeNull();
      expect(mv!.steps).toBe(steps);
      expect(formatMove(mv!)).toBe(canonical);
    }
    expect(parseMove('')).toBeNull();
    expect(parseMove('X+')).toBeNull();
    expect(parseMove('U9')).toBeNull();
  });

  it('round-trips full algorithms and computes exact inverses', () => {
    const seq = parseAlgorithm("F+ B- R2 L' U3+ D3- F2");
    expect(formatAlgorithm(seq)).toBe("F+ B- R2 L' U3+ D3- F2");

    const inv = invertAlgorithm(seq);
    expect(formatAlgorithm(inv)).toBe('F2 D3+ U3- L R2 B+ F-');
    expect(invertMove({ face: 'F', steps: 4 }).steps).toBe(4);
    expect(() => parseAlgorithm('U+ Z-')).toThrow();
  });
});
