/**
 * Counts pieces and stickers, and cells that are neither on the surface nor inside the core, over a grid
 * of cut depths: which depth triples give the real Teraminx's topology.
 *
 *   npx vitest run -c tools/teraminx/vitest.config.ts probe
 */
import { it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { CUTS, type Cuts } from '../../src/teraminx/config';
import { FACES } from '../../src/teraminx/geometry';
import { PIECES, buildPieces, cells } from '../../src/teraminx/pieces';

it('probe', () => {
  const t0 = performance.now();
  buildPieces();
  console.log('build', (performance.now() - t0).toFixed(0), 'ms');
  const byKind: Record<string, number> = {};
  for (const p of PIECES) byKind[p.kind] = (byKind[p.kind] ?? 0) + 1;
  console.log('configured', CUTS, PIECES.length, byKind);
  for (const d of [CUTS, [0.9, 0.8, 0.7], [0.86, 0.74, 0.62], [0.9, 0.77, 0.61], [0.83, 0.73, 0.63]] as Cuts[]) {
    const all = cells(d, false);
    const surf = all.filter((c) => c.faces.some((f) => Math.abs(f.plane.d - 1) < 1e-9));
    const hidden = all.filter((c) => !surf.includes(c) && !FACES.every((f) => Math.abs(dot(f.n, c.centroid)) < d[0])).length;
    const stickers = surf.reduce((n, c) => n + c.faces.filter((f) => Math.abs(f.plane.d - 1) < 1e-9).length, 0);
    console.log(d.join(' '), 'all', all.length, 'surface', surf.length, 'stickers', stickers, 'hidden', hidden);
  }
});
