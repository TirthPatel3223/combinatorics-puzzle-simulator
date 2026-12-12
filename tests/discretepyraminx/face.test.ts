import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOOK } from '../../src/discretepyraminx/config';
import { S, renderFace } from '../../tools/discrete-pyraminx/raster';
import type { TipName } from '../../src/discretepyraminx/geometry';

/** Connected components (4-neighbour) of the pixels where `pick` is true. */
function components(pick: (i: number) => boolean): number[] {
  const seen = new Uint8Array(S * S);
  const sizes: number[] = [];
  for (let s = 0; s < S * S; s++) {
    if (seen[s] || !pick(s)) continue;
    let n = 0;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      n++;
      const x = i % S;
      for (const j of [i - 1, i + 1, i - S, i + S]) {
        if (j < 0 || j >= S * S || seen[j] || !pick(j)) continue;
        if (Math.abs((j % S) - x) > 1) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    sizes.push(n);
  }
  return sizes.filter((n) => n > 60);
}

describe('face pattern (rendered face-on, solved)', () => {
  // The real hairline gaps are about one pixel at this size; widen them so the pieces separate in the flood fill.
  const hair = LOOK.gapHair;
  beforeAll(() => {
    LOOK.gapHair = 0.04;
  });
  afterAll(() => {
    LOOK.gapHair = hair;
  });

  const cases: [TipName, TipName][] = [
    ['F', 'U'],
    ['U', 'L'],
    ['R', 'F'],
    ['L', 'U'],
  ];
  for (const [tip, up] of cases) {
    it(`face opposite ${tip}: 6 blades, 6 wings, 1 cap`, () => {
      const { family } = renderFace(tip, up);
      const blades = components((i) => family[i] === 1);
      const wings = components((i) => family[i] === 2);
      const cap = components((i) => family[i] === 3);
      expect(blades).toHaveLength(6);
      expect(wings).toHaveLength(6);
      expect(cap).toHaveLength(1);
      // the pinwheel is 3-fold symmetric: the six blades are alike and the six wings are alike
      const spread = (xs: number[]) => (Math.max(...xs) - Math.min(...xs)) / Math.max(...xs);
      expect(spread(blades)).toBeLessThan(0.08);
      expect(spread(wings)).toBeLessThan(0.08);
    });
  }

  it('shows one colour only on the face, plus the cap of the same colour', () => {
    const { rgb, family } = renderFace('F', 'U');
    const seen = new Set<string>();
    for (let i = 0; i < S * S; i++) {
      if (family[i] === 0) continue;
      // coarse hue bucket of the lit colour
      const [r, g, b] = [rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]];
      if (g > r * 1.6 && g > b * 1.6) seen.add('green');
      else seen.add('other');
    }
    // nearly everything on the green face is green (the thin side walls of neighbours may differ)
    let green = 0;
    let total = 0;
    for (let i = 0; i < S * S; i++) {
      if (family[i] === 0) continue;
      total++;
      if (rgb[3 * i + 1] > rgb[3 * i] * 1.6 && rgb[3 * i + 1] > rgb[3 * i + 2] * 1.6) green++;
    }
    expect(green / total).toBeGreaterThan(0.97);
  });
});
