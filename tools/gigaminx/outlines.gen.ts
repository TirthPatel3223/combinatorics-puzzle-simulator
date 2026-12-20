/**
 * The sticker outlines on face U (canonical: x right, z down on the page, seen from outside) for a grid
 * of cut depths (CUT_OUTER, CUT_INNER), for the photo fit (fit.py). Uses the app's own pieces and
 * stickerOutline, so the fit scores the same shapes the app draws.
 *
 *   npx vitest run -c tools/gigaminx/vitest.config.ts outlines
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { buildPieces } from '../../src/gigaminx/pieces';
import { stickerOutline } from '../../src/gigaminx/render/meshes';

it('writes outlines', () => {
  const out: Record<string, { kind: string; pts: [number, number][] }[]> = {};
  const inners = [0.619, 0.622, 0.626, 0.63, 0.635, 0.64, 0.65, 0.66, 0.68, 0.7];
  for (let o = 0.74; o <= 0.921; o += 0.01) {
    for (const ci of inners) {
      const co = Math.round(o * 100) / 100;
      if (ci > co - 0.04) continue;
      const pieces = buildPieces(co, ci);
      if (pieces.length !== 242) continue;
      const list: { kind: string; pts: [number, number][] }[] = [];
      for (const p of pieces) {
        for (const s of p.stickers) {
          if (s.face !== 0) continue;
          const ol = stickerOutline(s, p.kind);
          if (ol) list.push({ kind: p.kind, pts: ol.points.map((q) => [q[0], q[2]] as [number, number]) });
        }
      }
      if (list.length === 31) out[`${co.toFixed(2)},${ci.toFixed(3)}`] = list;
    }
  }
  mkdirSync('fit-out/gigaminx', { recursive: true });
  writeFileSync('fit-out/gigaminx/outlines.json', JSON.stringify(out));
  console.log(Object.keys(out).length, 'depth pairs');
});
