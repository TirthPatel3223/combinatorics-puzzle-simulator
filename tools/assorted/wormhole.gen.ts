/** The Wormhole I is part of the mixup engine: writes its final meshes for lay.py and its favicon. */
import { mkdirSync, writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import type * as THREE from 'three';
import { it } from 'vitest';
import { getMixupSpec, type MixupSpec } from '../../src/mixup/catalog';
import { coreRadiusForFamily, FACE_COLORS } from '../../src/mixup/config';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { MixupState } from '../../src/mixup/state';
import { CUBE_GROUP } from '../../src/assorted/kit';

const FACES = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
async function meshes(spec: MixupSpec) {
  const wasm = await Module();
  wasm.setup();
  const pieces = MixupState.solved(spec).pieces;
  return buildAllPieceMeshSpecs(pieces, coreRadiusForFamily(spec.family), wasm, undefined, spec.hollow).map((m) => {
    const p: number[] = [], i: number[] = [], c: number[] = [];
    const put = (g: THREE.BufferGeometry, color: number) => {
      const at = g.getAttribute('position'), idx = g.getIndex(), from = p.length / 3;
      for (let k = 0; k < at.count; k++) p.push(+at.getX(k).toFixed(4), +at.getY(k).toFixed(4), +at.getZ(k).toFixed(4)), c.push(color);
      for (let k = 0; k < (idx?.count ?? at.count); k++) i.push(from + (idx ? idx.getX(k) : k));
    };
    put(m.bodyGeo, -1);
    for (const s of m.stickers) put(s.geometry, FACES.indexOf(s.face as never));
    return { p, i, c };
  });
}
it('wormhole', async () => {
  const s = getMixupSpec('witeden-wormhole-i');
  const kinds = MixupState.solved(s).pieces.map((p) => ['corner', 'plus-outer-edge', 'plus-inner-edge'].indexOf(p.kind) + 1);
  mkdirSync('fit-out/assorted/mesh', { recursive: true });
  writeFileSync('fit-out/assorted/mesh/witeden-wormhole-i.json', JSON.stringify({ poses: {}, group: CUBE_GROUP, colors: FACES.map((f) => `#${FACE_COLORS[f].toString(16).padStart(6, '0')}`), kinds, right: await meshes(s), wrong: await meshes({ ...s, tCut: s.tCut + 0.05, tOut: s.tOut! + 0.05 }) }));
});
