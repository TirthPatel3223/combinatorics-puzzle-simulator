import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { buildSlicesForSpec } from '../../src/mixup/geometry';
import { formatMoves, invertMoves, parseMoves } from '../../src/mixup/notation';

describe('Mixup notation parsing & formatting', () => {
  it('parses, formats, and inverts 45°, 90°, and wide/inner moves cleanly', () => {
    const spec = getMixupSpec('4x4-mixup-edge-split');
    const sliceMap = new Map(buildSlicesForSpec(spec).map((s) => [s.id, s]));
    const parsed = parseMoves("U R' E F2 Eu Ed' Mr2 Rw Uw' M3", sliceMap);
    expect(parsed).toEqual([
      { slice: 'U', steps: 1 },
      { slice: 'R', steps: -1 },
      { slice: 'E', steps: 1 },
      { slice: 'F', steps: 2 },
      { slice: 'Eu', steps: 1 },
      { slice: 'Ed', steps: -1 },
      { slice: 'Mr', steps: 2 },
      { slice: 'Rw', steps: 1 },
      { slice: 'Uw', steps: -1 },
      { slice: 'M', steps: 3 },
    ]);
    const formatted = formatMoves(parsed, sliceMap);
    expect(parseMoves(formatted, sliceMap)).toEqual(parsed);
    const inv = invertMoves(parsed);
    expect(inv).toHaveLength(parsed.length);
  });

  it('rejects 4-layer moves on a 3x3 cube and supports +/- notation', () => {
    const spec3 = getMixupSpec('3x3-mixup');
    const sliceMap3 = new Map(buildSlicesForSpec(spec3).map((s) => [s.id, s]));
    expect(() => parseMoves('Eu', sliceMap3)).toThrow();
    expect(parseMoves("M+ E- S2'", sliceMap3)).toEqual([
      { slice: 'M', steps: 1 },
      { slice: 'E', steps: -1 },
      { slice: 'S', steps: -2 },
    ]);
  });
});
