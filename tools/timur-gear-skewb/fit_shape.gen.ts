/**
 * Fits the face pattern's free numbers (LAYOUT in config.ts) to the photos: for tp01 and tp02 the model is
 * rendered through the fitted cameras and the blurred sticker masks compared. shop1 is held out and only
 * reported. Cameras are re-fitted afterwards by fit.gen.ts. Writes fit-out/timur-gear-skewb/shape.json.
 *
 *   npx vitest run -c tools/timur-gear-skewb/vitest.config.ts fit_shape
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { LAYOUT } from '../../src/timurgearskewb/config';
import { buildPieceMeshes } from '../../src/timurgearskewb/render/solids';
import { blur, camera, loadPgm, patternSearch, rasterize, softDice, trisOf } from './lib';

const OUT = 'fit-out/timur-gear-skewb';

type Key = keyof typeof LAYOUT;
/** name, lower, upper, first step */
const FREE: [Key, number, number, number][] = [
  ['floorDepth', 0.06, 0.3, 0.03],
  ['plateauMargin', 0.02, 0.09, 0.01],
  ['capLeg', 0.2, 0.8, 0.04],
  ['carrierSink', 0.06, 0.3, 0.03],
  ['edgeTabFrom', 0.3, 0.7, 0.04],
  ['edgeTabTo', 0.6, 0.95, 0.04],
  ['edgeTabInto', 0.1, 0.4, 0.03],
  ['blockAt', 0.2, 0.55, 0.03],
  ['blockHalf', 0.07, 0.2, 0.02],
];

it('fits the layout', async () => {
  const wasm = await loadManifoldKernel();
  const cams = JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf-8')) as Record<string, { params: number[]; up: 1 | -1; W: number; H: number }>;
  const fitOn = ['tp01', 'tp02'];
  const all = [...fitOn, 'shop1'];
  const masks = Object.fromEntries(all.map((n) => [n, loadPgm(`${OUT}/${n}.stk.pgm`)]));
  const blurred = Object.fromEntries(all.map((n) => [n, blur(masks[n].data, masks[n].w, masks[n].h, 2)]));
  const apply = (p: number[]) => {
    FREE.forEach(([k], i) => {
      (LAYOUT as Record<string, number>)[k] = p[i];
    });
    LAYOUT.edgeTabTo = Math.max(LAYOUT.edgeTabTo, LAYOUT.edgeTabFrom + 0.15);
  };
  const dicesOf = (names: string[]) => {
    const tris = trisOf(buildPieceMeshes(wasm));
    return names.map((n) => {
      const c = cams[n];
      const r = rasterize(tris, camera(c.params, c.up), c.W, c.H);
      return softDice(blur(r.stk, c.W, c.H, 2), blurred[n]);
    });
  };
  const loss = (p: number[]) => {
    if (p.some((v, i) => v < FREE[i][1] || v > FREE[i][2])) return 9;
    apply(p);
    try {
      const d = dicesOf(fitOn);
      return 1 - d.reduce((a, b) => a + b, 0) / d.length;
    } catch {
      return 9;
    }
  };
  const p0 = FREE.map(([k]) => LAYOUT[k] as number);
  const before = loss(p0);
  const res = patternSearch(p0, FREE.map((f) => f[3]), loss, 12, 0.15);
  apply(res.p);
  const d = dicesOf(all);
  const out = {
    before: 1 - before,
    after: 1 - res.loss,
    dice: Object.fromEntries(all.map((n, i) => [n, d[i]])),
    layout: Object.fromEntries(FREE.map(([k]) => [k, LAYOUT[k]])),
  };
  writeFileSync(`${OUT}/shape.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
});
