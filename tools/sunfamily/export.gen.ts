/**
 * Writes the app's final sticker meshes, in place, for tools/sunfamily/layover.py: once as they are and
 * once with the Sunminx's cuts at the wrong depth (0.45 for 0.51), to show that the layover tells a
 * wrong model from a right one. One set per position ("moves") in tools/sunfamily/photos/<model>.json.
 *
 *   MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts export
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it, vi } from 'vitest';
import type { ModelId } from '../../src/sunfamily/spec';

const MODEL = (process.env.MODEL ?? 'heavens-eyes') as ModelId;

async function build(depth: number | null, positions: readonly string[]) {
  vi.resetModules();
  vi.doMock('../../src/sunminx/config', async (original) => {
    const real = await original<typeof import('../../src/sunminx/config')>();
    return { ...real, CUT_DEPTH: depth ?? real.CUT_DEPTH };
  });
  const { loadManifoldKernel } = await import('../../src/render/manifold');
  const { loadSpec } = await import('../../src/sunfamily/specs');
  const { SunState, createModel } = await import('../../src/sunfamily/state');
  const { SHAPES } = await import('../../src/sunfamily/pieces');
  const { createNotation } = await import('../../src/sunfamily/notation');
  const { buildShape, faceBasis } = await import('../../src/sunminx/render/csg');
  const { quaternionOf } = await import('../../src/sunfamily/render/meshes');
  const { to3D } = await import('../../src/render/polygon2d');
  const wasm = await loadManifoldKernel();
  const model = createModel(await loadSpec(MODEL));
  const meshes = SHAPES.map((_, s) => buildShape(wasm, s));
  const { parseSequence } = createNotation(model.spec.faces.map((f) => f.name));
  const out: Record<string, unknown> = {};
  for (const moves of positions) {
    const state = SunState.solved(model);
    for (const m of parseSequence(moves)) if (!state.apply(m)) throw new Error(`"${moves}" is blocked`);
    out[moves] = model.pieces.flatMap((p, id) => {
      const pose = state.pose(id);
      const q = quaternionOf(pose.m);
      const put = (v: readonly number[]) => new THREE.Vector3(v[0], v[1], v[2]).applyQuaternion(q).add(new THREE.Vector3(...pose.t)).toArray().map((x) => +x.toFixed(5));
      return meshes[p.shape].stickers.map((s, i) => ({
        kind: SHAPES[p.shape].kind === 'corner' && p.cluster >= 0 && (p.colors[i] === model.geometry.clusters[p.cluster].color) ? 'hollow' : SHAPES[p.shape].kind,
        color: p.colors[i],
        at: s.outline.map((o) => put(to3D(faceBasis(s.face), o, 0))),
        n: new THREE.Vector3(...faceBasis(s.face).normal).applyQuaternion(q).toArray().map((x) => +x.toFixed(5)),
      }));
    });
  }
  const { faces } = model.geometry;
  return { faces: faces.map((f, i) => ({ name: f.name, n: f.normal, d: f.distance, color: model.spec.faces[i].color })), positions: out };
}

it('exports', async () => {
  const { photos } = JSON.parse(readFileSync(`tools/sunfamily/photos/${MODEL}.json`, 'utf8'));
  const positions = [...new Set<string>(photos.map((p: { moves?: string }) => p.moves ?? ''))];
  const dir = `fit-out/sunfamily/${MODEL}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/mesh.json`, JSON.stringify({ right: await build(null, positions), wrong: await build(0.45, positions) }));
});
