import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { GEARWORKS, type GearworkId } from '../../src/gearworks/ids';
import { type Machine, type Move, type State, applyAll } from '../../src/gearworks/machine';
import { parseAlgorithm } from '../../src/gearworks/notation';
import { buildParts, filletOf, roundedSolid } from '../../src/gearworks/render/solids';
import { type GearworkSpec, specOf } from '../../src/gearworks/specs';
import { loadManifoldKernel } from '../../src/render/manifold';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

/** Largest overlap in mm³ between two bodies, `t` of the way through a turn. */
function worst(spec: GearworkSpec, k: Machine, solids: Record<string, Manifold>, s: State, m: Move | null = null, t = 0): [number, string] {
  const placed = k.bodies.map((b) => {
    const { m: r, at = [0, 0, 0] } = k.place(s, b.id, m, t);
    const solid = solids[b.part].transform([r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, at[0], at[1], at[2], 1]);
    return { part: b.part, solid, box: solid.boundingBox() };
  });
  let max: [number, string] = [0, ''];
  for (let i = 0; i < placed.length; i++)
    for (let j = i + 1; j < placed.length; j++) {
      const [a, b] = [placed[i], placed[j]];
      if ([0, 1, 2].some((c) => a.box.min[c] > b.box.max[c] || b.box.min[c] > a.box.max[c])) continue;
      const x = a.solid.intersect(b.solid);
      const v = x.volume() * (spec.mm / 2) ** 3;
      x.delete();
      if (v > max[0]) max = [v, `${a.part}+${b.part}`];
    }
  for (const p of placed) p.solid.delete();
  return max;
}
/** The turns to follow for every puzzle, after a few others. */
const TURNS: Record<GearworkId, readonly (readonly [string, string])[]> = {
  'qiyi-speed-gear-cube': [['', 'R2'], ["U2 R2'", 'F2']],
  'hellocube-gear-cube-extreme': [['', 'R2'], ["U R2'", 'F2'], ['R2', 'U']],
  'qiyi-crazy-gear-cube': [['', 'R2'], ["U2 R2'", 'F2']],
  'lanlan-geary-cube': [['', 'R2']],
  'timur-gear-cube-extreme': [['', 'UFR'], ["UFL' UFR", 'UBR']],
  'qiyi-2x2-gear-cube': [['', 'G'], ['U2', "R3'"]],
  'qiyi-gear-ball': [['', 'G'], ['U2', "R3'"]],
  'sam-gear-orbit-cube': [['', 'F'], ['R U', 'F']],
  'sam-gear-orbit-city-cube': [['', 'U'], ['U R', 'L']],
  'sam-gear-orbit-bandaged-2': [['', 'U'], ['U R2', "R'"]],
  'sam-gear-orbit-bandaged-4': [['', 'F'], ['F2 R2', 'L']],
};
const SAMPLES = 13;

describe.each(GEARWORKS.map((g) => g.id))('%s', (id) => {
  it('parts are whole, rounded only at the rim, and keep clear at rest and in motion', () => {
    const spec = specOf(id);
    const parts = buildParts(wasm, (m) => m, spec);
    for (const [name, p] of Object.entries(parts)) {
      const r = roundedSolid(p, filletOf(spec));
      expect(r.volume() / p.solid.volume(), `${name} after rounding`).toBeGreaterThan(0.9);
      expect(r.subtract(p.solid).volume() * (spec.mm / 2) ** 3, name).toBeLessThan(0.02);
      for (const s of p.stickers) expect(s.indices.length, name).toBeGreaterThan(0);
    }
    const solids = Object.fromEntries(Object.entries(parts).map(([n, p]) => [n, p.solid]));
    const k = spec.machine();
    const report: string[] = [];
    let max = 0;
    for (const [from, turn] of TURNS[id]) {
      const s = applyAll(k, k.solved(), parseAlgorithm(k, from) as Move[]);
      const [m] = parseAlgorithm(k, turn) as Move[];
      for (let i = 0; i < SAMPLES; i++) {
        const [v, pair] = worst(spec, k, solids, s, m, i / (SAMPLES - 1));
        max = Math.max(max, v);
        if (v > 0.05) report.push(`${from} | ${turn} ${i}/${SAMPLES - 1}: ${pair} ${v.toFixed(3)} mm³`);
      }
    }
    expect(max, report.join('\n')).toBeLessThan(0.05);
  }, 120_000);
});

it('a gear train with a wrong tooth count is caught', async () => {
  const { gearCube } = await import('../../src/gearworks/gearcube');
  const spec = specOf('qiyi-speed-gear-cube');
  const solids = Object.fromEntries(Object.entries(buildParts(wasm, (m) => m, spec)).map(([n, p]) => [n, p.solid]));
  const k = gearCube({ teeth: 4 });
  expect(Math.max(...[0.25, 0.5, 0.75].map((t) => worst(spec, k, solids, k.solved(), { name: 'R', n: 1 }, t)[0]))).toBeGreaterThan(5);
}, 60_000);
