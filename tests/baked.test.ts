/**
 * The ready-made files in public/geometry (docs/ready-made-files.md). If a test here fails after a change to an engine: `npm run bake`,
 * then commit public/geometry and tools/bake/index.json.
 */
// @ts-expect-error The project has no types for Node.
import { readFileSync, readdirSync } from 'node:fs';
// @ts-expect-error The same.
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { geometryKey } from '../src/render/bakedFiles';
import { unpackGeometry } from '../src/render/geometryFile';
import { packGeometry } from '../src/render/geometryPack';
import { decodeParts, encodeParts, provideModel, recordParts } from '../src/render/modelStore';
import { PUZZLE_LIBRARY } from '../src/ui/puzzleLibrary';
import { puzzleHref } from '../src/ui/puzzleTabs';
import { difference } from '../tools/bake/check.mjs';
import { readIndex, staleGroups } from '../tools/bake/plugin.mjs';

const root = '.';
const index = readIndex(root);
const read = (key: string): string => gunzipSync(readFileSync(`public/geometry/${key}-${index.files[key][1]}.geo`)).toString();

describe('ready-made files', () => {
  it('fit the code they were made with (otherwise: npm run bake)', () => {
    expect(staleGroups(root, index)).toEqual([]);
  });

  it('are all there, and no others', () => {
    const named = Object.entries(index.files).map(([key, [, hash]]) => `${key}-${hash}.geo`);
    expect((readdirSync('public/geometry') as string[]).filter((f) => f.endsWith('.geo')).sort()).toEqual(named.sort());
  });

  it('cover every puzzle that cuts its pieces (a new puzzle needs npm run bake)', () => {
    const pages = PUZZLE_LIBRARY.flatMap((e) => (e.models ? e.models.map((m) => puzzleHref(m)) : [e.href])).map((href) => new URLSearchParams(href.slice(href.indexOf('?'))));
    const keys = new Set(pages.filter((q) => q.get('puzzle') !== 'cuboids').map((q) => geometryKey(q.get('puzzle')!, q)));
    const { plain, quick } = index;
    expect([...keys].filter((k) => !index.files[k] && !plain.includes(k))).toEqual([]);
    expect([...keys].filter((k) => !index.files[`${k}.scrambles`] && !quick.includes(k))).toEqual([]);
  });

  it('hold several different scrambles where there are any', () => {
    const files = Object.keys(index.files).filter((k) => k.endsWith('.scrambles'));
    expect(files.length).toBeGreaterThan(20);
    for (const key of files) {
      const list = JSON.parse(read(key)) as unknown[];
      expect(list.length, key).toBeGreaterThanOrEqual(5);
      expect(new Set(list.map((s) => JSON.stringify(s))).size, key).toBe(list.length);
    }
  });
});

describe('packing geometry', () => {
  it('gives back the same tree, and meshes within a tenth of a pixel', async () => {
    const ball = new THREE.SphereGeometry(1, 40, 30);
    const box = new THREE.BoxGeometry(1, 2, 3);
    const tree = { parts: [{ name: 'ball', body: ball }, { name: 'box', body: box, axis: [0, 0.5, 1] }], count: 2, none: null };
    const triangles = { before: 0, after: 0 };
    const back = unpackGeometry(new Uint8Array(await packGeometry(tree, triangles))) as typeof tree;
    expect(back.parts.map((p) => p.name)).toEqual(['ball', 'box']);
    expect(back.parts[1].axis).toEqual([0, 0.5, 1]);
    expect(back.none).toBeNull();
    expect(triangles.after).toBeLessThanOrEqual(triangles.before);
    for (const [i, was] of [ball, box].entries()) {
      const now = back.parts[i].body;
      was.computeBoundingBox();
      now.computeBoundingBox();
      for (const side of ['min', 'max'] as const) expect(now.boundingBox![side].distanceTo(was.boundingBox![side])).toBeLessThan(0.003);
    }
    const p = back.parts[0].body.getAttribute('position');
    for (let k = 0; k < p.count; k++) expect(Math.abs(Math.hypot(p.getX(k), p.getY(k), p.getZ(k)) - 1)).toBeLessThan(0.002);
  });

  it('counts the vertices of body and stickers anew, and refuses numbers it does not know', async () => {
    // A body of two triangles and two stickers on it, one of them in one place with the body.
    const square = (z: number, x = 0) => [x, 0, z, x + 1, 0, z, x + 1, 1, z, x, 0, z, x + 1, 1, z, x, 1, z];
    const positions = new Float32Array([...square(0), ...square(0), ...square(0.1, 2)]);
    const mesh = { positions, normals: new Float32Array(positions.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), indices: Uint32Array.from({ length: 18 }, (_, i) => i), bodyVerts: 6, stickers: [[6, 12], [12, 18]] };
    const back = unpackGeometry(await packGeometry(mesh)) as typeof mesh;
    expect(back.bodyVerts).toBe(4);
    expect(back.stickers).toEqual([[4, 8], [8, 12]]);
    for (let v = 8; v < 12; v++) expect(back.positions[3 * v]).toBeGreaterThan(1.99);
    await expect(packGeometry({ ...mesh, lastOfBody: 5 })).rejects.toThrow('lastOfBody');
    // The same for a number of triangles that stands beside the mesh.
    const body = { positions, normals: mesh.normals, indices: mesh.indices };
    const twice = { ...body, indices: Uint32Array.from([0, 0, 1, ...body.indices.slice(0, 6), ...body.indices]) };
    const thin = unpackGeometry(await packGeometry({ body: twice, dullIndices: 9, volume: 1 })) as { body: typeof body; dullIndices: number };
    expect(thin.dullIndices).toBe(6);
    expect(thin.body.indices.length).toBe(24);
    await expect(packGeometry({ body, firstPart: 6 })).rejects.toThrow('firstPart');
  });

  it('leaves every vertex of the stored icosahedra to the body or a sticker', () => {
    const files = Object.entries(index.files as Record<string, readonly [string, string]>).filter(([k, [g]]) => g === 'icosa' && !/\.(model|scrambles)$/.test(k));
    expect(files.length).toBeGreaterThan(20);
    for (const [k, [, hash]] of files) {
      const { shapes } = unpackGeometry(new Uint8Array(gunzipSync(readFileSync(`public/geometry/${k}-${hash}.geo`)))) as { shapes: { positions: Float32Array; bodyVerts: number; stickers: [number, number][] }[] };
      for (const s of shapes) expect([[0, s.bodyVerts], ...s.stickers].at(-1)![1], k).toBe(s.positions.length / 3);
    }
  });
});

describe('stored models', () => {
  it('come back from JSON as they were', () => {
    const parts = { cells: [{ at: [0.1234567890123, -0, 1e-7], in: Int32Array.of(3, 4) }], pts: Float64Array.of(1 / 3, 2) };
    const back = decodeParts(encodeParts(parts)) as typeof parts;
    expect(back.cells[0].in).toEqual(Int32Array.of(3, 4));
    expect(back.pts[0]).toBeCloseTo(1 / 3, 9);
    expect(Object.is(back.cells[0].at[1], 0)).toBe(true);
    expect(() => encodeParts({ bad: () => 1 })).toThrow();
    expect(() => encodeParts({ bad: Infinity })).toThrow();
  });

  // One of each engine: the file holds what the engine works out, and the model made from it is the same.
  it.each([
    ['dodeca', 'mf8-multi-dodecahedron'],
    ['icosa', 'verypuzzle-classical-tuttminx'],
    ['tetra', 'yuxin-5x5-pyraminx'],
    ['remold', 'qj-skewb-ultimate'],
    ['cubemods', 'limcube-crucis-cube-v1'],
    ['prisms', 'j2-triangular-prism'],
    ['shapemods', 'lee-square-2-barrel'],
  ])('%s: the stored model of %s is the one the engine finds', async (engine, id) => {
    const { MODELS } = await import('../tools/bake/groups.mjs');
    const modules = import.meta.glob('../src/{dodeca,icosa,tetra,remold,cubemods,prisms,shapemods}/{ids,specs,model,pieces}.ts');
    const [ids, make] = await MODELS[engine].make((file: string) => modules[`../src/${engine}/${file}`]());
    expect(ids).toContain(id);
    const found: Record<string, unknown> = {};
    recordParts((key, part, value) => key === id && (found[part] = value));
    const live = make(id);
    recordParts(null);
    const file = read(`${id}.model`);
    expect(difference(found, decodeParts(file), 1e-6)).toBeNull();
    provideModel(id, decodeParts(file));
    if (engine !== 'dodeca' && engine !== 'tetra') expect(difference(live, make(id), 1e-5)).toBeNull();
  });
});
