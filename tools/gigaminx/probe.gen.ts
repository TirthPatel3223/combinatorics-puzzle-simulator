/**
 * Counts pieces and stickers per kind, and cells that are neither on the surface nor inside the core,
 * over a grid of cut depths: which (CUT_OUTER, CUT_INNER) give the real Gigaminx's topology.
 *
 *   npx vitest run -c tools/gigaminx/vitest.config.ts probe
 */
import { it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { FACES } from '../../src/gigaminx/geometry';
import { PIECES, cells } from '../../src/gigaminx/pieces';

it('probe', () => {
  const t0 = performance.now();
  const byKind: Record<string, number> = {};
  for (const p of PIECES) byKind[p.kind] = (byKind[p.kind] ?? 0) + 1;
  console.log('configured', PIECES.length, byKind, (performance.now() - t0).toFixed(0), 'ms');
  const rows: string[] = [];
  for (let o = 0.7; o <= 0.921; o += 0.02) {
    for (let i = 0.4; i < o - 0.03; i += 0.02) {
      const all = cells(o, i, false);
      const surf = all.filter((c) => c.faces.some((f) => Math.abs(f.plane.d - 1) < 1e-9));
      const inCore = (c: (typeof all)[0]) => FACES.every((f) => Math.abs(dot(f.n, c.centroid)) < o);
      const hidden = all.filter((c) => !surf.includes(c) && !inCore(c)).length;
      const stickers = surf.reduce((n, c) => n + c.faces.filter((f) => Math.abs(f.plane.d - 1) < 1e-9).length, 0);
      const ok = surf.length === 242 && stickers === 372 && hidden === 0;
      rows.push(`${o.toFixed(2)} ${i.toFixed(2)}: surface ${surf.length} stickers ${stickers} hidden ${hidden}${ok ? '  OK' : ''}`);
    }
  }
  console.log(rows.join('\n'));
});
