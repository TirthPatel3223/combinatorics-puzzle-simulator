import { describe, expect, it } from 'vitest';
import {
  bracketSticker,
  centreSticker,
  cogSticker2d,
  cornerSticker,
  faceStickers,
} from '../../src/gear3/meffert/stickers';
import { MM } from '../../src/gear3/config';
import { MEFFERT_STICKER_REF } from './fixtures/meffert-sticker-reference';

function signedArea(poly: readonly (readonly [number, number])[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    s += x0 * y1 - x1 * y0;
  }
  return 0.5 * s;
}

describe("Meffert's Gear Cube 3×3 parametric sticker sketches", () => {
  it('matches Python fitter reference polygons within 1e-6 across all 4 sticker families', () => {
    const pairs = [
      ['centre', centreSticker(), MEFFERT_STICKER_REF.centre],
      ['corner', cornerSticker(), MEFFERT_STICKER_REF.corner],
      ['cog', cogSticker2d(), MEFFERT_STICKER_REF.cog],
      ['bracket', bracketSticker(), MEFFERT_STICKER_REF.bracket],
    ] as const;

    for (const [name, actual, expected] of pairs) {
      expect(actual, `${name} vertex count`).toHaveLength(expected.length);
      for (let i = 0; i < expected.length; i++) {
        expect(actual[i][0], `${name}[${i}].x`).toBeCloseTo(expected[i][0], 6);
        expect(actual[i][1], `${name}[${i}].y`).toBeCloseTo(expected[i][1], 6);
      }
      expect(signedArea(actual), `${name} CCW positive area`).toBeGreaterThan(0);
    }
  });

  it('produces all 13 well-separated CCW face stickers (1 centre + 4 corners + 4 cogs + 4 brackets)', () => {
    const polys = faceStickers();
    expect(polys).toHaveLength(13);
    for (const p of polys) {
      expect(p.length).toBeGreaterThanOrEqual(8);
      expect(signedArea(p)).toBeGreaterThan(0);
      // Every vertex stays cleanly inside [-30, +30] mm cube envelope
      for (const [x, y] of p) {
        expect(Math.abs(x)).toBeLessThan(30 * MM);
        expect(Math.abs(y)).toBeLessThan(30 * MM);
      }
    }
  });
});
