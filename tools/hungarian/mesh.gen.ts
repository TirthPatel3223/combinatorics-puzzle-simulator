/**
 * Writes the app's final meshes for tools/hungarian/layover.py: fit-out/hungarian-rings/mesh.json, the 38 balls in the order of
 * the places and then the plastic.
 *   npx vitest run --config tools/hungarian/vitest.config.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { SHAPE } from '../../src/rounds/puzzles/hungarian';
import { PLASTIC, buildHungarian } from '../../src/rounds/render/hungarian';

it('writes the meshes', async () => {
  const wasm = await Module();
  wasm.setup();
  const parts = buildHungarian(wasm).map((b) => ({ p: Array.from(b.positions, (x) => +x.toFixed(5)), i: Array.from(b.indices) }));
  mkdirSync('fit-out/hungarian-rings', { recursive: true });
  writeFileSync('fit-out/hungarian-rings/mesh.json', JSON.stringify({ centre: SHAPE.centre, ball: SHAPE.ball, plastic: PLASTIC, parts }));
});
