/**
 * Renders the final meshes through the cameras fitted to the photos (fit-out/timur/lay_poses.json).
 *   npx vitest run -c tools/gearocta/vitest.config.ts render      then: python tools/gearocta/layover.py
 * Next to the model it renders two wrong ones: gears with shorter, thinner teeth, and gears a quarter of a tooth out of phase.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it, vi } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { GearOctaState } from '../../src/gearocta/state';
import { midTurn } from '../../src/gearocta/render/animator';
import { CORNER_AXIS } from '../../src/gearocta/geometry';
import { axisAngleMat3, mat3Mul, type Mat3 } from '../../src/puzzle/vec';
import type { Vec3 } from '../../src/puzzle/vec';
import { raster, triangles } from './lib';

const OUT = 'fit-out/timur';
/** Photo size at scale 1 and the scale rendered. */
const VIEWS: Record<string, [number, number, number]> = { GearOctahedronPhoto: [913, 1000, 1], jaap: [256, 256, 3], jr272: [1130, 634, 1], jr320: [1130, 634, 1], jr194: [1130, 634, 1], jr216: [1130, 634, 1], SampleMove: [852, 1000, 1] };
/** Storer turned the corner R for his photo; the angle in quarter turns, found by trying (layover.py prints the score of each). */
const TURNS = (process.env.TURNS ?? '0.31').split(',').map(Number);

export function rodrigues(r: number[]): number[] {
  const a = Math.hypot(...r) || 1e-12, [x, y, z] = r.map((v) => v / a), c = Math.cos(a), s = Math.sin(a), C = 1 - c;
  return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C];
}
it('render', async () => {
  const wasm = await loadManifoldKernel();
  const poses = JSON.parse(readFileSync(`${OUT}/lay_poses.json`, 'utf8')) as Record<string, { p: number[]; c: number[] }>;
  mkdirSync(`${OUT}/lay`, { recursive: true });
  const solved = GearOctaState.solved();
  const draw = (name: string, out: string, tris: ReturnType<typeof triangles>) => {
    const { p, c } = poses[name];
    const [w, h, k] = VIEWS[name], W = Math.round(w * k), H = Math.round(h * k), R = rodrigues(p.slice(0, 3)), asp = p[7] ?? 1;
    const rot = (n: Vec3): Vec3 => [R[0] * n[0] + R[1] * n[1] + R[2] * n[2], R[3] * n[0] + R[4] * n[1] + R[5] * n[2], R[6] * n[0] + R[7] * n[1] + R[8] * n[2]];
    const r = raster(tris, W, H, (q) => { const v = rot(q); return [v[0] + p[3], v[1] + p[4], v[2] + p[5]]; }, (v) => [((p[6] * v[0]) / v[2] + c[0]) * k, ((p[6] * asp * v[1]) / v[2] + c[1]) * k], rot);
    writeFileSync(`${OUT}/lay/${out}.rgb`, r.rgb); writeFileSync(`${OUT}/lay/${out}.kind`, r.kind); writeFileSync(`${OUT}/lay/${out}.json`, JSON.stringify({ W, H, k }));
  };
  const { buildGearOctaGeometry } = await import('../../src/gearocta/render/solids');
  const geo = buildGearOctaGeometry(wasm);
  const right = triangles(geo, solved);
  if (TURNS.length > 1) return drawTurned();
  const askew = triangles(geo, solved, (id, m) => (id < 18 ? mat3Mul(m, axisAngleMat3([0, 0, 1], (11.25 * Math.PI) / 180)) : m));
  vi.resetModules();
  vi.doMock('../../src/gearocta/config', async (orig) => {
    const c = (await orig()) as typeof import('../../src/gearocta/config');
    const thin = (g: typeof c.CORNER_GEAR) => ({ ...g, tip: g.tip - 0.05, half: 0.8 * g.half });
    return { ...c, CORNER_GEAR: thin(c.CORNER_GEAR), EDGE_GEAR: thin(c.EDGE_GEAR), NOTCH: thin(c.NOTCH) };
  });
  const wrong = await import('../../src/gearocta/render/solids');
  const thin = triangles(wrong.buildGearOctaGeometry(wasm), solved);
  for (const name of Object.keys(poses)) {
    if (name === 'SampleMove') continue;
    draw(name, name, right);
    draw(name, `${name}-askew`, askew);
    draw(name, `${name}-thin`, thin);
  }
  drawTurned();

  function drawTurned(): void {
    const moving = new Set(solved.moving('R'));
    const on = { corner: (i: number) => i === 4, edge: (i: number) => [1, 5, 8, 10].includes(i) };
    for (const q of TURNS) {
      const layer: Mat3 = axisAngleMat3(CORNER_AXIS.R, (-q * Math.PI) / 2);
      // the model spins its gears by 5 teeth in a quarter turn; the others are controls
      for (const teeth of TURNS.length > 1 ? [5] : [5, 3, 4, 6, 7]) {
        const extra = ((teeth - 5) * q * Math.PI) / 4;
        const at = (id: number, m: Mat3): Mat3 => {
          if (!moving.has(id)) return m;
          const t = midTurn(solved, { corner: 'R' }, q, id);
          return id >= 18 ? t : mat3Mul(t, axisAngleMat3([0, 0, 1], id < 6 ? -extra : extra));
        };
        draw('SampleMove', `SampleMove${TURNS.length > 1 ? q : teeth === 5 ? '' : `-spin${teeth}`}`, triangles(geo, solved, at, (kind, i) => (on[kind](i) ? layer : null)));
      }
    }
  }
});
