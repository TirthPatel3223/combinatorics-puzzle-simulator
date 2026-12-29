import type { ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import type { GearworkId } from '../../src/gearworks/ids';
import { CUT } from '../../src/gearworks/orbit';
import { buildGeometry } from '../../src/gearworks/render/solids';
import { specOf } from '../../src/gearworks/specs';
import { loadManifoldKernel } from '../../src/render/manifold';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

/** Smallest and largest x and y of the stickers of a part that lie in the front face. */
function front(id: GearworkId, part: string): [number, number, number, number] {
  const box: [number, number, number, number] = [9, -9, 9, -9];
  for (const s of buildGeometry(wasm, specOf(id), null)[part].stickers) {
    if (s.normal[2] < 0.9) continue;
    for (let i = 0; i < s.positions.length; i += 3) {
      const [x, y] = [Math.abs(s.positions[i]), Math.abs(s.positions[i + 1])];
      box[0] = Math.min(box[0], x);
      box[1] = Math.max(box[1], x);
      box[2] = Math.min(box[2], y);
      box[3] = Math.max(box[3], y);
    }
  }
  return box;
}

describe.each<GearworkId>(['sam-gear-orbit-cube', 'sam-gear-orbit-city-cube', 'sam-gear-orbit-bandaged-2', 'sam-gear-orbit-bandaged-4'])('%s', (id) => {
  it('has the pattern at the size that photos of three faces show', () => {
    expect(CUT).toBeCloseTo(0.3864, 4);
    const [x0, x1, y0, y1] = front(id, 'quarter');
    // a quarter starts beside the cuts and reaches as far as its disc
    for (const v of [x0, y0]) expect(v).toBeGreaterThan(CUT);
    for (const v of [x1, y1]) expect(v).toBeLessThan(CUT + 0.245 / 1.03);
  });
  it('has the same black border at the cuts as at the edge of the cube', () => {
    const [x0, x1, y0, y1] = front(id, 'corner');
    const borders = [x0 - CUT, 1 - x1, y0 - CUT, 1 - y1];
    // in units of half an edge, 28.5 mm: 0.005 is 0.14 mm
    expect(Math.max(...borders) - Math.min(...borders)).toBeLessThan(0.005);
    expect(Math.min(...borders)).toBeGreaterThan(0.045);
  });
});
