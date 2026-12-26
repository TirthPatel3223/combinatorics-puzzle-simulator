/**
 * Exports the CTO's final 3D meshes (rounded bodies and stickers, solved) to
 * fit-out/cto/mesh.json for the photo layover (layover.py).
 *
 *   npx vitest run -c tools/cto/vitest.config.ts export
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { PIECES } from '../../src/cto/pieces';
import { buildVisuals } from '../../src/cto/render/meshes';

it('exports the meshes', () => {
  const triangles = (mesh: THREE.Mesh): number[][] => {
    const g = mesh.geometry;
    const pos = g.getAttribute('position');
    const index = g.getIndex();
    const count = index ? index.count : pos.count;
    const out: number[][] = [];
    for (let t = 0; t < count; t += 3) {
      const tri: number[] = [];
      for (let k = 0; k < 3; k++) {
        const i = index ? index.getX(t + k) : t + k;
        tri.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      }
      out.push(tri);
    }
    return out;
  };
  const meshes = buildVisuals().visuals.flatMap((v) =>
    v.group.children.map((obj, i) => ({
      sticker: i > 0,
      kind: PIECES[v.piece].kind,
      triangles: triangles(obj as THREE.Mesh),
    })),
  );
  mkdirSync('fit-out/cto', { recursive: true });
  writeFileSync('fit-out/cto/mesh.json', JSON.stringify(meshes));
});
