/**
 * The sticker outlines on face U (canonical: x right, z down on the page, seen from outside) for triples
 * of cut depths, for the photo fit (fit.py). Uses the app's own pieces and stickerOutline, so the fit
 * scores the same shapes the app draws. fit.py asks for the triples it needs: it writes them to
 * fit-out/teraminx/want.json (["0.880,0.760,0.630", ...]) and runs this.
 *
 *   npx vitest run -c tools/teraminx/vitest.config.ts outlines
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUTS, type Cuts } from '../../src/teraminx/config';
import { buildPieces } from '../../src/teraminx/pieces';
import { stickerOutline } from '../../src/teraminx/render/meshes';

const DIR = 'fit-out/teraminx';

it('writes outlines', () => {
  mkdirSync(DIR, { recursive: true });
  const steps = (lo: number, hi: number) =>
    Array.from({ length: Math.round((hi - lo) / 0.006) + 1 }, (_, i) => lo + 0.006 * i);
  const want: string[] = existsSync(`${DIR}/want.json`)
    ? JSON.parse(readFileSync(`${DIR}/want.json`, 'utf-8'))
    : steps(0.85, 0.904).flatMap((a) =>
        steps(0.727, 0.787).flatMap((b) => steps(0.619, 0.661).map((c) => [a, b, c].map((v) => v.toFixed(3)).join(','))),
      );
  if (!want.includes(CUTS.map((v) => v.toFixed(3)).join(','))) want.push(CUTS.map((v) => v.toFixed(3)).join(','));
  const out: Record<string, { kind: string; pts: [number, number][] }[]> = {};
  for (const key of want) {
    const depths = key.split(',').map(Number) as unknown as Cuts;
    const pieces = buildPieces(depths);
    if (pieces.length !== 542) continue;
    const list: { kind: string; pts: [number, number][] }[] = [];
    for (const p of pieces) {
      for (const s of p.stickers) {
        if (s.face !== 0) continue;
        const ol = stickerOutline(s, p.kind);
        if (ol) list.push({ kind: p.kind, pts: ol.points.map((q) => [+q[0].toFixed(5), +q[2].toFixed(5)] as [number, number]) });
      }
    }
    if (list.length === 61) out[key] = list;
  }
  writeFileSync(`${DIR}/outlines.json`, JSON.stringify(out));
  console.log(Object.keys(out).length, 'depth triples');
});
