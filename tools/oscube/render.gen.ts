/**
 * Writes the triangles of the app's own meshes to fit-out/oscube/<name>.json for layover.py, solved and as in museum photo 10.
 *
 *   npx vitest run -c tools/oscube/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { parseSequence } from '../../src/oscube/notation';
import { buildVisuals, placeAll } from '../../src/oscube/render/meshes';
import { OsCubeState } from '../../src/oscube/state';

it('writes the triangles', () => {
  mkdirSync('fit-out/oscube', { recursive: true });
  for (const [name, text] of [['solved', "R R'"], ['photo10', "R' F'"]] as const) {
    const state = OsCubeState.solved();
    const visuals = buildVisuals(state.poles);
    for (const m of parseSequence(text)) state.apply(m);
    placeAll(visuals, state);
    visuals.root.updateMatrixWorld(true);
    const tris: number[][] = [];
    const v = new THREE.Vector3();
    visuals.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible) return;
      // 0 the body, 1 a tile, 2 a sticker
      const kind = o.name === 'sticker' ? 2 : o.parent?.name.startsWith('tile') ? 1 : 0;
      const colour = (o.material as THREE.MeshPhysicalMaterial).color.getHex();
      const p = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).getAttribute('position');
      for (let i = 0; i < p.count; i += 3) {
        const at = [0, 1, 2].flatMap((k) => v.fromBufferAttribute(p, i + k).applyMatrix4(o.matrixWorld).toArray());
        tris.push([kind, colour, ...at.map((x) => Math.round(x * 1e5) / 1e5)]);
      }
    });
    writeFileSync(`fit-out/oscube/${name}.json`, JSON.stringify(tris));
    console.log(name, tris.length, 'triangles');
  }
});
