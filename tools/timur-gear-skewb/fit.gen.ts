/**
 * Fits a camera to each solved photo by maximising the overlap of the model's sticker and silhouette
 * masks with the photo's (prep.py), starting from the known kind of corner at the front. Writes
 * fit-out/timur-gear-skewb/cameras.json.
 *
 *   npx vitest run -c tools/timur-gear-skewb/vitest.config.ts fit
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildPieceMeshes } from '../../src/timurgearskewb/render/solids';
import { blur, camera, loadPgm, patternSearch, rasterize, softDice, trisOf } from './lib';

const OUT = 'fit-out/timur-gear-skewb';
const D2R = Math.PI / 180;

interface Photo {
  readonly name: string;
  readonly up: 1 | -1;
  /** Starting azimuth and elevation, degrees. */
  readonly az: number;
  readonly el: number;
}

const PHOTOS: Photo[] = [
  { name: 'tp01', up: 1, az: 45, el: 36 },
  { name: 'tp02', up: -1, az: 225, el: -36 },
  { name: 'shop1', up: 1, az: 45, el: 30 },
];

it('fits the cameras', async () => {
  const wasm = await loadManifoldKernel();
  const tris = trisOf(buildPieceMeshes(wasm));
  const cams: Record<string, unknown> = existsSync(`${OUT}/cameras.json`) ? JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf-8')) : {};
  for (const photo of PHOTOS) {
    if (process.env.ONLY && photo.name !== process.env.ONLY) continue;
    const stk = loadPgm(`${OUT}/${photo.name}.stk.pgm`);
    const sil = loadPgm(`${OUT}/${photo.name}.sil.pgm`);
    const { w: W, h: H } = stk;
    const R = 3;
    const bStk = blur(stk.data, W, H, R);
    const bSil = blur(sil.data, W, H, R);
    // centre and size of the photo's silhouette
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let i = 0; i < W * H; i++) if (sil.data[i] > 127) { sx += i % W; sy += Math.floor(i / W); n++; }
    const cx0 = sx / n;
    const cy0 = sy / n;
    const score = (p: number[]) => {
      const r = rasterize(tris, camera(p, photo.up), W, H);
      return 1 - (0.7 * softDice(blur(r.stk, W, H, R), bStk) + 0.3 * softDice(blur(r.sil, W, H, R), bSil));
    };
    // size: scale the focal length until the model's silhouette has the photo's area
    const probe = (f: number) => rasterize(tris, camera([photo.az * D2R, photo.el * D2R, 0, 14, f, cx0, cy0], photo.up), W, H);
    let f = 1400;
    for (let k = 0; k < 4; k++) {
      const area = probe(f).sil.reduce((a, v) => a + (v > 127 ? 1 : 0), 0);
      f *= Math.sqrt(n / Math.max(1, area));
    }
    let best: { p: number[]; loss: number } | null = null;
    const prior = existsSync(`${OUT}/cameras.json`) && process.env.REFINE && !process.env.ONLY
      ? (JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf-8')) as Record<string, { params: number[] }>)[photo.name]?.params
      : undefined;
    if (prior) best = { p: prior, loss: score(prior) };
    for (const da of prior ? [] : [-12, 0, 12]) {
      for (const de of [-8, 0, 8]) {
        for (const roll of [-6, 0, 6]) {
          const p0 = [(photo.az + da) * D2R, (photo.el + de) * D2R, roll * D2R, 14, f, cx0, cy0];
          const r = patternSearch(p0, [4 * D2R, 4 * D2R, 3 * D2R, 1.5, f * 0.04, 5, 5], score, 14, 0.1);
          if (!best || r.loss < best.loss) best = r;
        }
      }
    }
    const fine = patternSearch(best!.p, [2 * D2R, 2 * D2R, 1.5 * D2R, 1.5, best!.p[4] * 0.03, 2, 2], score, 40, 0.04);
    const r = rasterize(tris, camera(fine.p, photo.up), W, H);
    console.log(photo.name, 'loss', fine.loss.toFixed(4), 'az/el/roll', fine.p.slice(0, 3).map((v) => (v / D2R).toFixed(1)), 'D,f', fine.p[3].toFixed(1), fine.p[4].toFixed(0));
    cams[photo.name] = { params: fine.p, up: photo.up, W, H, loss: fine.loss };
    expect(r.sil.length).toBe(W * H);
  }
  writeFileSync(`${OUT}/cameras.json`, JSON.stringify(cams, null, 1));
});
