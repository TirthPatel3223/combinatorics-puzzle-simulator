/**
 * Fit the face pattern's free numbers (PATTERN, LOOK, CELL) to the rectified photo masks by coordinate descent
 * on the mean sticker-mask Dice. Run layover.py first (it writes the rectified photo masks).
 *
 *   npx vitest run -c tools/discrete-pyraminx/vitest.config.ts fit
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CELL, LOOK, PATTERN } from '../../src/discretepyraminx/config';
import type { TipName } from '../../src/discretepyraminx/geometry';
import { S, renderFace } from './raster';

const OUT = 'fit-out/discrete-pyraminx';
const log = (...a: unknown[]) => appendFileSync(`${OUT}/fit.txt`, a.join(' ') + '\n');
const PHOTOS: { name: string; tip: TipName; up: TipName }[] = [
  { name: 'zii04-green', tip: 'F', up: 'U' },
  { name: 'mus01-green', tip: 'F', up: 'U' },
  { name: 'zii03-blue', tip: 'U', up: 'L' },
];

function pgm(path: string): Uint8Array {
  const b = readFileSync(path);
  return new Uint8Array(b.subarray(b.length - S * S));
}

const photos = PHOTOS.map((p) => ({ ...p, mask: pgm(`${OUT}/photo_${p.name}_mask.pgm`), inside: pgm(`${OUT}/inside.pgm`) }));

function score(): { mean: number; each: number[] } {
  const each = photos.map((p) => {
    const r = renderFace(p.tip, p.up).mask;
    let inter = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i < S * S; i++) {
      if (!p.inside[i]) continue;
      const pm = p.mask[i] > 0;
      const rm = r[i] === 255;
      if (pm) a++;
      if (rm) b++;
      if (pm && rm) inter++;
    }
    return (2 * inter) / (a + b);
  });
  return { mean: each.reduce((x, y) => x + y, 0) / each.length, each };
}

interface Param {
  name: string;
  get: () => number;
  set: (v: number) => void;
  step: number;
  min: number;
  max: number;
}
const P = (name: string, o: Record<string, number>, key: string, step: number, min: number, max: number): Param => ({
  name,
  get: () => o[key],
  set: (v) => {
    o[key] = v;
  },
  step,
  min,
  max,
});

it('fits the face pattern', () => {
  writeFileSync(`${OUT}/fit.txt`, '');
  const params = [
    P('wingTrunc', PATTERN, 'wingTrunc', 0.01, 0.04, 0.2),
    P('chanInner', PATTERN, 'chanInner', 0.005, 0.012, 0.1),
    P('chanOuter', PATTERN, 'chanOuter', 0.003, 0.004, 0.04),
    P('bladeFoot', PATTERN, 'bladeFoot', 0.01, 0.25, 0.45),
    P('gapHair', LOOK, 'gapHair', 0.002, 0.006, 0.04),
    P('gapChannel', LOOK, 'gapChannel', 0.008, 0.02, 0.14),
    P('cell.size', CELL, 'size', 0.01, 0.3, 0.5),
  ];
  let best = score();
  log('start', best.mean.toFixed(4), best.each.map((x) => x.toFixed(3)).join(' '));
  for (let round = 0; round < 6; round++) {
    let improved = false;
    for (const p of params) {
      for (const dir of [1, -1]) {
        for (;;) {
          const old = p.get();
          const next = old + dir * p.step;
          if (next < p.min - 1e-9 || next > p.max + 1e-9) break;
          p.set(next);
          const s = score();
          if (s.mean > best.mean + 1e-5) {
            best = s;
            improved = true;
          } else {
            p.set(old);
            break;
          }
        }
      }
    }
    log('round', round, best.mean.toFixed(4), best.each.map((x) => x.toFixed(3)).join(' '));
    if (!improved) break;
  }
  log(JSON.stringify(Object.fromEntries(params.map((p) => [p.name, +p.get().toFixed(4)]))));
});
