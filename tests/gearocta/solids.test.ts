import { beforeAll, describe, expect, it } from 'vitest';
import type { ManifoldToplevel } from 'manifold-3d';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { PART_KINDS, buildGearOctaGeometry, buildParts, defaultFillet, roundedSolid } from '../../src/gearocta/render/solids';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

describe('bodies', () => {
  it('are single watertight solids, sharp and rounded', () => {
    scoped((keep) => {
      const t0 = performance.now();
      const parts = buildParts(wasm, keep);
      process.stdout.write('\n' + ['sharp ms', performance.now() - t0].join(' ') + '\n');
      for (const k of PART_KINDS) {
        const t = performance.now();
        const r = roundedSolid(parts[k], defaultFillet());
        process.stdout.write('\n' + [k, 'fillet ms', performance.now() - t, r.numTri()].join(' ') + '\n');
        for (const m of [parts[k].solid, r]) {
          expect(m.status(), k).toBe('NoError');
          const pieces = m.decompose().map(keep);
          expect([k, pieces.length]).toEqual([k, 1]);
        }
      }
    });
  });
  it('has 4, 2 and 1 stickers per prototype', () => {
    const t = performance.now();
    const g = buildGearOctaGeometry(wasm);
    process.stdout.write('\n' + ['build ms', performance.now() - t, PART_KINDS.map((k) => [k, g[k].body.indices.length / 3])].join(' ') + '\n');
    expect([g.cornerGear, g.edgeGear, g.face].map((x) => x.stickers.length)).toEqual([4, 2, 1]);
  });
});
