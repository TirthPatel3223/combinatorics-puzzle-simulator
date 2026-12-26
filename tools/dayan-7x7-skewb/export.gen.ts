/**
 * Writes the app's sticker outlines (3D, in the cube [-1, 1]^3) to fit-out/dayan-7x7-skewb/stickers.json
 * for the camera fit and the layover (layover.py).
 *
 *   npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts export
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { MM } from '../../src/dayan7skewb/config';
import { PIECES } from '../../src/dayan7skewb/pieces';
import { stickerOutline } from '../../src/dayan7skewb/render/meshes';
import { FACE_NORMALS } from '../../src/puzzle/pieces';
import type { Vec3 } from '../../src/puzzle/vec';
import { insetConvexBy, planeBasis, roundConvex, to2D, to3D } from '../../src/render/polygon2d';

/** The outline stickerOutline draws, with the borders and corner radii (mm) given instead of the app's. */
function outlineWith(s: (typeof PIECES)[number]['stickers'][number], margin: number, edge: number, radius: number, tri: number) {
  const n = FACE_NORMALS[s.face];
  const poly = s.polygon;
  const basis = planeBasis(poly[0], n);
  const flat = poly.map((p) => to2D(basis, p));
  const onEdge = (a: Vec3, b: Vec3) =>
    [0, 1, 2].some((k) => n[k] === 0 && Math.abs(Math.abs(a[k]) - 1) < 1e-6 && Math.abs(a[k] - b[k]) < 1e-6);
  const r = (poly.length === 3 ? tri : radius) * MM;
  const inner = insetConvexBy(flat, (i) => (onEdge(poly[i], poly[(i + 1) % poly.length]) ? edge : margin) * MM + r);
  if (!inner) return null;
  return roundConvex(inner, r, 8).map((p) => to3D(basis, p, 0));
}

it('exports the sticker outlines', () => {
  const out = PIECES.flatMap((p) =>
    p.stickers.flatMap((s) => {
      const o = stickerOutline(s);
      return o ? [{ kind: p.kind, face: s.face, cell: s.polygon, poly: o.points }] : [];
    }),
  );
  mkdirSync('fit-out/dayan-7x7-skewb', { recursive: true });
  writeFileSync('fit-out/dayan-7x7-skewb/stickers.json', JSON.stringify(out));
  // the same stickers for a grid of border widths, for the margin fit (fit.py --margins)
  const grid: Record<string, unknown> = {};
  for (const margin of [0.6, 0.75, 0.9]) {
    for (const edge of [1.4, 1.8]) {
      for (const radius of [0.4, 0.9, 1.5]) {
        grid[`${margin}_${edge}_${radius}`] = PIECES.flatMap((p) =>
          p.stickers.flatMap((s) => {
            const o = outlineWith(s, margin, edge, radius, Math.min(radius, 0.8));
            return o ? [{ kind: p.kind, face: s.face, poly: o }] : [];
          }),
        );
      }
    }
  }
  writeFileSync('fit-out/dayan-7x7-skewb/stickers-grid.json', JSON.stringify(grid));
});
