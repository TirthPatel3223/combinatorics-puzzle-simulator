/**
 * Dumps the triangles of the app's real DeCETH meshes (bevelled bodies and vinyl stickers, solved)
 * for layover.py.
 *
 *   DECETH_MESH_OUT=/some/dir/mesh.json npx vitest run --config tools/deceth/vitest.config.ts
 */
import { writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { COLORS } from '../../src/deceth/config';
import { buildModel } from '../../src/deceth/pieces';
import { pieceGeometry } from '../../src/deceth/render/meshes';

const triangles = (g: THREE.BufferGeometry): number[] => {
  const flat = g.index ? g.toNonIndexed() : g;
  return Array.from(flat.getAttribute('position').array as Float32Array, (v) => +v.toFixed(6));
};

it('exports the solved DeCETH meshes', () => {
  const out = process.env.DECETH_MESH_OUT;
  if (!out) throw new Error('set DECETH_MESH_OUT to the JSON file to write');
  const bodies: number[][] = [];
  const stickers: { face: string; kind: string; tri: number[] }[] = [];
  for (const piece of buildModel().pieces) {
    if (!piece.stickers.length) continue;
    const geo = pieceGeometry(piece);
    bodies.push(triangles(geo.body));
    geo.stickers.forEach((g, i) => {
      stickers.push({ face: piece.stickers[i].face, kind: piece.kind, tri: triangles(g) });
    });
  }
  writeFileSync(out, JSON.stringify({ colors: COLORS, bodies, stickers }));
});
