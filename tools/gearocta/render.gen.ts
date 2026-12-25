/**
 * Renders the final meshes through the cameras fitted to the photos (fit-out/timur/shape2.json).
 *   npx vitest run -c tools/gearocta/vitest.config.ts render      (then: python tools/gearocta/layover.py)
 * PERTURB=1 renders a deliberately wrong model too.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildGearOctaGeometry } from '../../src/gearocta/render/solids';
import { GearOctaState } from '../../src/gearocta/state';
import type { Vec3 } from '../../src/puzzle/vec';
import { raster, triangles } from './lib';

const OUT = 'fit-out/timur';
/** Photo size at scale 1 and the scale rendered. */
const VIEWS: Record<string, [number, number, number]> = { GearOctahedronPhoto: [913, 1000, 1], jaap: [256, 256, 3], jr272: [1130, 634, 1], jr320: [1130, 634, 1], jr194: [1130, 634, 1], jr216: [1130, 634, 1] };

export function rodrigues(r: number[]): number[] {
  const a = Math.hypot(...r) || 1e-12, [x, y, z] = r.map((v) => v / a), c = Math.cos(a), s = Math.sin(a), C = 1 - c;
  return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C];
}
it('render', async () => {
  const wasm = await loadManifoldKernel();
  const poses = JSON.parse(readFileSync(`${OUT}/shape2.json`, 'utf8')).poses;
  mkdirSync(`${OUT}/lay`, { recursive: true });
  const tris = triangles(buildGearOctaGeometry(wasm), GearOctaState.solved());
  for (const [name, { p, c }] of Object.entries(poses) as [string, { p: number[]; c: number[] }][]) {
    const [w, h, k] = VIEWS[name], W = Math.round(w * k), H = Math.round(h * k), R = rodrigues(p.slice(0, 3)), asp = p[7] ?? 1;
    const rot = (n: Vec3): Vec3 => [R[0] * n[0] + R[1] * n[1] + R[2] * n[2], R[3] * n[0] + R[4] * n[1] + R[5] * n[2], R[6] * n[0] + R[7] * n[1] + R[8] * n[2]];
    const r = raster(tris, W, H, (q) => { const v = rot(q); return [v[0] + p[3], v[1] + p[4], v[2] + p[5]]; }, (v) => [((p[6] * v[0]) / v[2] + c[0]) * k, ((p[6] * asp * v[1]) / v[2] + c[1]) * k], rot);
    writeFileSync(`${OUT}/lay/${name}.rgb`, r.rgb); writeFileSync(`${OUT}/lay/${name}.kind`, r.kind); writeFileSync(`${OUT}/lay/${name}.json`, JSON.stringify({ W, H, k }));
  }
});
