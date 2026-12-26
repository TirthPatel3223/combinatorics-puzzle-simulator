/**
 * Export the Gear Mastermorphix's real app meshes for the photo layover (layover.py).
 *
 *   npx vitest run --config tools/gear-mastermorphix/vitest.config.ts tools/gear-mastermorphix/export_mesh.gen.ts
 *
 * Writes fit-out/gear-mastermorphix/<MORPHIX_OUT or mesh.json>: the distinct meshes, and one entry per piece or gear that places
 * them in the solved puzzle. MORPHIX_SET='{"gear":{"tipR":0.24}}' overrides constants (to score a deliberately wrong model).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { CUBE_GROUP } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { MORPHIX } from '../../src/gear3/render/morphix';
import { type PiecePartGeometry, buildGear3Geometry } from '../../src/gear3/render/pieces';
import { loadManifoldKernel } from '../../src/render/manifold';

const OUT = 'fit-out/gear-mastermorphix';

it('exports the Gear Mastermorphix meshes', async () => {
  const set = JSON.parse(process.env.MORPHIX_SET ?? '{}') as Record<string, unknown>;
  for (const [k, v] of Object.entries(set)) {
    const target = MORPHIX as unknown as Record<string, unknown>;
    if (v && typeof v === 'object') Object.assign(target[k] as object, v);
    else target[k] = v;
  }
  const model = buildGear3Model(getGear3Spec('gear-mastermorphix'));
  const geo = buildGear3Geometry(await loadManifoldKernel(), model);
  const round = (a: Float32Array): number[] => Array.from(a, (x) => Math.round(x * 1e5) / 1e5);
  const meshes: { family: string; V: number[]; F: number[] }[] = [];
  const ids = new Map<Float32Array, number>();
  const meshId = (family: string, positions: Float32Array, indices: Uint32Array): number => {
    let id = ids.get(positions);
    if (id === undefined) {
      id = meshes.push({ family, V: round(positions), F: Array.from(indices) }) - 1;
      ids.set(positions, id);
    }
    return id;
  };
  const placed: { mesh: number; color: string | null; dir: number[]; gear: boolean; m: readonly number[] }[] = [];
  const add = (part: PiecePartGeometry, family: string, ori: number, dir: number[], gear: boolean): void => {
    const m = CUBE_GROUP.elements[ori];
    placed.push({ mesh: meshId('body', part.body.positions, part.body.indices), color: null, dir, gear, m });
    for (const s of part.stickers) placed.push({ mesh: meshId(family, s.positions, s.indices), color: s.color, dir, gear, m });
  };
  const home = { corner: [1, 1, 1], centre: [0, 0, 1], edge: [0, 1, 1] };
  const family = { corner: 'corner', centre: 'centre', edge: 'bracket' };
  for (const p of model.pieces) {
    const m = CUBE_GROUP.elements[p.homeOri];
    const h = home[p.kind];
    const dir = [0, 1, 2].map((i) => Math.round(m[3 * i] * h[0] + m[3 * i + 1] * h[1] + m[3 * i + 2] * h[2]));
    add(geo.parts[p.id], family[p.kind], p.homeOri, dir, false);
    if (p.kind === 'edge') add(geo.cogs[p.edgeIndex]!, 'gear', p.homeOri, dir, true);
  }
  placed.push({ mesh: meshId('body', geo.core.positions, geo.core.indices), color: null, dir: [0, 0, 0], gear: false, m: CUBE_GROUP.elements[0] });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/${process.env.MORPHIX_OUT ?? 'mesh.json'}`, JSON.stringify({ meshes, placed }));
  const tris = (id: number): number => meshes[id].F.length / 3;
  console.log('distinct meshes', meshes.length, 'triangles in the scene', placed.reduce((n, p) => n + tris(p.mesh), 0));
});
