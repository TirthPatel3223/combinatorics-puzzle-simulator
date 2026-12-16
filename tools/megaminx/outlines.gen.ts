/**
 * The sticker outlines on face U (canonical: x right, z down on the page, seen from outside) for a range
 * of cut depths, for the photo fit (fit.py). Uses the app's own stickerOutline, so the fit scores the
 * same shapes the app draws.
 *
 *   npx vitest run -c tools/megaminx/vitest.config.ts outlines
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { adjacent } from '../../src/megaminx/geometry';
import { cellOf } from '../../src/megaminx/pieces';
import { stickerOutline } from '../../src/megaminx/render/meshes';

it('writes outlines', () => {
  const out: Record<string, { kind: string; pts: [number, number][] }[]> = {};
  for (let c = 0.5; c <= 0.951; c += 0.01) {
    const cut = Math.round(c * 100) / 100;
    const list: { kind: string; pts: [number, number][] }[] = [];
    const sets: number[][] = [[0]];
    for (let b = 1; b < 12; b++) if (adjacent(0, b)) sets.push([0, b]);
    for (let b = 1; b < 12; b++) for (let d = b + 1; d < 12; d++) if (adjacent(0, b) && adjacent(0, d) && adjacent(b, d)) sets.push([0, b, d]);
    let ok = true;
    for (const set of sets) {
      const poly = cellOf(set, cut);
      const f = poly?.faces.find((g) => Math.abs(g.plane.n[1] - 1) < 1e-9 && Math.abs(g.plane.d - 1) < 1e-9);
      if (!poly || !f) { ok = false; break; }
      const kind = set.length === 1 ? 'centre' : set.length === 2 ? 'edge' : 'corner';
      const o = stickerOutline({ face: 0, polygon: f.verts.map((i) => poly.vertices[i]) }, kind);
      if (!o) { ok = false; break; }
      list.push({ kind, pts: o.points.map((p) => [p[0], p[2]] as [number, number]) });
    }
    if (ok && list.length === 11) out[String(cut)] = list;
  }
  mkdirSync('fit-out/megaminx', { recursive: true });
  writeFileSync('fit-out/megaminx/outlines.json', JSON.stringify(out));
  console.log(Object.keys(out).length);
});
