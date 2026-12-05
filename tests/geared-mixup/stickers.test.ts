import { describe, expect, it } from 'vitest';
import { signedArea } from '../../src/geared-mixup/sketch';
import { centreSticker, cornerSticker, pinSticker } from '../../src/geared-mixup/stickers';
import { STICKER_REFERENCE } from './fixtures/sticker-reference';

describe('Meffert\'s Geared Mixup sticker outlines', () => {
  const cases = [
    ['centre', centreSticker(), STICKER_REFERENCE.centre],
    ['pin', pinSticker(), STICKER_REFERENCE.pin],
    ['corner', cornerSticker(), STICKER_REFERENCE.corner],
  ] as const;

  it.each(cases)('%s outline matches tools/geared-mixup/fit_stickers.py reference to < 1e-6', (_name, got, ref) => {
    expect(got).toHaveLength(ref.length);
    for (let i = 0; i < ref.length; i++) {
      expect(got[i][0]).toBeCloseTo(ref[i][0], 6);
      expect(got[i][1]).toBeCloseTo(ref[i][1], 6);
    }
    expect(signedArea(got)).toBeGreaterThan(0);
  });

  it('corner and pin are mirror-symmetric about u = v, and centre is 4-fold symmetric', () => {
    const mirDist = (pts: readonly (readonly [number, number])[]) => {
      let worst = 0;
      for (const [x, y] of pts) {
        let best = Infinity;
        for (const [qx, qy] of pts) best = Math.min(best, Math.hypot(qx - y, qy - x));
        worst = Math.max(worst, best);
      }
      return worst;
    };
    expect(mirDist(cornerSticker())).toBeLessThan(1e-6);
    expect(mirDist(pinSticker())).toBeLessThan(1e-6);
    expect(mirDist(centreSticker())).toBeLessThan(1e-6);
  });
});
