/**
 * Renders the model through the fitted cameras (fit.gen.ts) and writes, per photo, the model's sticker and
 * silhouette masks, then prints the Dice of the sticker masks. layover.py makes the sheets.
 *
 *   npx vitest run -c tools/timur-gear-skewb/vitest.config.ts layover
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { CORNER_STICKER, SUN_STAR } from '../../src/timurgearskewb/outlines';
import { buildPieceMeshes } from '../../src/timurgearskewb/render/solids';
import { FAMILIES, camera, dice, loadPgm, rasterize, trisOf } from './lib';

const OUT = 'fit-out/timur-gear-skewb';

const pgm = (path: string, w: number, h: number, a: Uint8Array) =>
  writeFileSync(path, Buffer.concat([Buffer.from(`P5\n${w} ${h}\n255\n`), a]));

it('renders the layover masks', async () => {
  const wasm = await loadManifoldKernel();
  const tris = trisOf(buildPieceMeshes(wasm));
  const cams = JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf-8')) as Record<string, { params: number[]; up: 1 | -1; W: number; H: number }>;
  const rows: string[] = [];
  for (const [name, c] of Object.entries(cams)) {
    const r = rasterize(tris, camera(c.params, c.up), c.W, c.H);
    pgm(`${OUT}/${name}.model.stk.pgm`, c.W, c.H, r.stk);
    pgm(`${OUT}/${name}.model.sil.pgm`, c.W, c.H, r.sil);
    const stk = loadPgm(`${OUT}/${name}.stk.pgm`);
    const sil = loadPgm(`${OUT}/${name}.sil.pgm`);
    const a = dice(r.stk, stk.data);
    const b = dice(r.sil, sil.data);
    // per family: the model's pixels of that family against the photo's stickers near them (within 5 px)
    const W = c.W;
    const near = (mask: Uint8Array, rad: number) => {
      const out = new Uint8Array(mask.length);
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const x = i % W;
        const y = (i / W) | 0;
        for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && xx < W && yy >= 0 && yy < c.H) out[yy * W + xx] = 255;
        }
      }
      return out;
    };
    const parts = FAMILIES.map((fam, k) => {
      const mine = Uint8Array.from(r.fam, (v) => (v === k + 1 ? 255 : 0));
      if (!mine.some((v) => v)) return `${fam} -`;
      const region = near(mine, 5);
      const theirs = Uint8Array.from(stk.data, (v, i) => (v > 127 && region[i] ? 255 : 0));
      return `${fam} ${dice(mine, theirs).dice.toFixed(2)}`;
    });
    rows.push(`${name}: stickers Dice ${a.dice.toFixed(3)} IoU ${a.iou.toFixed(3)}; silhouette Dice ${b.dice.toFixed(3)}; per family: ${parts.join(', ')}`);
  }
  // control: the same cameras with a deliberately wrong model (star 8% bigger, corner sticker 12% smaller about its corner)
  const star = SUN_STAR as unknown as [number, number][];
  const corner = CORNER_STICKER as unknown as [number, number][];
  const keepStar = star.map((p) => [...p] as [number, number]);
  const keepCorner = corner.map((p) => [...p] as [number, number]);
  star.forEach((p) => { p[0] *= 1.08; p[1] *= 1.08; });
  corner.forEach((p) => { p[0] = 1 - (1 - p[0]) * 0.88; p[1] = 1 - (1 - p[1]) * 0.88; });
  const bad = trisOf(buildPieceMeshes(wasm));
  const control: string[] = [];
  for (const [name, c] of Object.entries(cams)) {
    const r = rasterize(bad, camera(c.params, c.up), c.W, c.H);
    control.push(`${name} ${dice(r.stk, loadPgm(`${OUT}/${name}.stk.pgm`).data).dice.toFixed(3)}`);
  }
  star.forEach((p, i) => { p[0] = keepStar[i][0]; p[1] = keepStar[i][1]; });
  corner.forEach((p, i) => { p[0] = keepCorner[i][0]; p[1] = keepCorner[i][1]; });
  rows.push(`perturbed (star x1.08, corner sticker x0.88): ${control.join(', ')}`);
  writeFileSync(`${OUT}/layover.txt`, rows.join('\n') + '\n');
  console.log(rows.join('\n'));
});
