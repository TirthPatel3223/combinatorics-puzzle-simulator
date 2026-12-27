/**
 * Export the app's own meshes of the seven LanLan gear shapes for the photo layover (layover.py).
 *
 *   npx vitest run --config tools/gear-lanlan/vitest.config.ts tools/gear-lanlan/export_mesh.gen.ts
 *
 * Writes fit-out/gear-lanlan/mesh_<shape>.json: the distinct meshes, and one entry per piece or gear that places them in
 * the solved puzzle. ONLY=octahedron,... limits the shapes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { GEAR3_CATALOG } from '../../src/gear3/catalog';
import { CUBE_GROUP } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { LANLAN } from '../../src/gear3/render/lanlanShapes';
import { type PiecePartGeometry, buildGear3Geometry } from '../../src/gear3/render/pieces';
import { loadManifoldKernel } from '../../src/render/manifold';

const OUT = 'fit-out/gear-lanlan';
const only = process.env.ONLY?.split(',');
const specs = GEAR3_CATALOG.filter((s) => s.family === 'lanlan' && (!only || only.includes(s.shape)));

it.each(specs)('exports $id', async (spec) => {
  const model = buildGear3Model(spec);
  const wasm = await loadManifoldKernel();
  const t0 = performance.now();
  const geo = buildGear3Geometry(wasm, model);
  const ms = performance.now() - t0;
  const round = (a: Float32Array): number[] => Array.from(a, (x) => Math.round((x / LANLAN.scale) * 1e5) / 1e5);
  const meshes: { V: number[]; F: number[] }[] = [];
  const ids = new Map<Float32Array, number>();
  const placed: { mesh: number; color: string | null; dir: number[]; gear: boolean; m: readonly number[] }[] = [];
  const meshId = (positions: Float32Array, indices: Uint32Array): number => {
    let id = ids.get(positions);
    if (id === undefined) ids.set(positions, (id = meshes.push({ V: round(positions), F: Array.from(indices) }) - 1));
    return id;
  };
  const add = (part: PiecePartGeometry, ori: number, dir: number[], gear: boolean): void => {
    const m = CUBE_GROUP.elements[ori];
    placed.push({ mesh: meshId(part.body.positions, part.body.indices), color: null, dir, gear, m });
    for (const s of part.stickers) placed.push({ mesh: meshId(s.positions, s.indices), color: s.color, dir, gear, m });
  };
  const home = { corner: [1, 1, 1], centre: [0, 0, 1], edge: [0, 1, 1] };
  for (const p of model.pieces) {
    const m = CUBE_GROUP.elements[p.homeOri];
    const h = home[p.kind];
    const dir = [0, 1, 2].map((i) => Math.round(m[3 * i] * h[0] + m[3 * i + 1] * h[1] + m[3 * i + 2] * h[2]));
    add(geo.parts[p.id], p.homeOri, dir, false);
    if (p.kind === 'edge') add(geo.cogs[p.edgeIndex]!, p.homeOri, dir, true);
  }
  placed.push({ mesh: meshId(geo.core.positions, geo.core.indices), color: null, dir: [0, 0, 0], gear: false, m: CUBE_GROUP.elements[0] });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/mesh_${spec.shape}.json`, JSON.stringify({ meshes, placed }));
  const kinds = { stickers: placed.filter((p) => p.color).length, corner: 0, centre: 0, edge: 0, gear: 0 };
  for (const p of model.pieces) {
    kinds[p.kind] += geo.parts[p.id].stickers.length;
    if (p.kind === 'edge') kinds.gear += geo.cogs[p.edgeIndex]!.stickers.length;
  }
  const tris = placed.reduce((n, p) => n + meshes[p.mesh].F.length / 3, 0);
  console.log(spec.shape, `${ms.toFixed(0)} ms, meshes ${meshes.length}, triangles ${tris}`, JSON.stringify(kinds));
});
