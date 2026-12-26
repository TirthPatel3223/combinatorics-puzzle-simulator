/**
 * Face-on orthographic render of the app's own sticker meshes on the U face (solved), for the photo
 * layover (layover.py). The picture spans ±SPAN face inradii, F towards the bottom.
 *
 *   npx vitest run -c tools/sunminx/vitest.config.ts render
 *
 * Writes fit-out/sunminx/face.pgm (0 none, 1 centre, 2 sliver, 3 kite, 4 edge, 5 corner). With
 * SUNMINX_DEPTH set, builds the model with that CUT_DEPTH and writes face_perturbed.pgm instead.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it, vi } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_APOTHEM } from '../../src/sunminx/geometry';
import { PIECES, SHAPES } from '../../src/sunminx/pieces';
import { buildShapes, buildVisuals, orient } from '../../src/sunminx/render/meshes';
import { SunminxState } from '../../src/sunminx/state';

vi.mock('../../src/sunminx/config', async (original) => {
  const real = await original<typeof import('../../src/sunminx/config')>();
  return { ...real, CUT_DEPTH: Number(process.env.SUNMINX_DEPTH ?? real.CUT_DEPTH) };
});

const S = 1100;
const SPAN = 1.3;
const FAMILY = { centre: 1, sliver: 2, kite: 3, edge: 4, corner: 5, hidden: 0 } as const;

it('renders the U face', async () => {
  mkdirSync('fit-out/sunminx', { recursive: true });
  const visuals = buildVisuals(buildShapes(await loadManifoldKernel()));
  const state = SunminxState.solved();
  const image = new Uint8Array(S * S);
  const v = new THREE.Vector3();
  const count = [0, 0, 0, 0, 0, 0];
  visuals.pieces.forEach((piece, id) => {
    orient(piece.group, state.orientation(id));
    piece.group.updateMatrixWorld(true);
    piece.group.children.forEach((child, i) => {
      if (i === 0 || PIECES[id].colors[i - 1] !== 0) return;
      const mesh = child as THREE.Mesh;
      const family = FAMILY[SHAPES[PIECES[id].shape].kind];
      count[family]++;
      const pos = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex()!;
      // the U face seen from above: x = X, image y (down) = Z
      const at = (k: number): [number, number] => {
        v.fromBufferAttribute(pos, index.getX(k)).applyMatrix4(mesh.matrixWorld);
        return [(v.x / FACE_APOTHEM / SPAN + 1) * (S / 2), (v.z / FACE_APOTHEM / SPAN + 1) * (S / 2)];
      };
      for (let t = 0; t < index.count; t += 3) {
        const p = [at(t), at(t + 1), at(t + 2)];
        const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
        if (Math.abs(area) < 1e-9) continue;
        const lo = (c: number) => Math.max(0, Math.floor(Math.min(p[0][c], p[1][c], p[2][c])));
        const hi = (c: number) => Math.min(S - 1, Math.ceil(Math.max(p[0][c], p[1][c], p[2][c])));
        for (let y = lo(1); y <= hi(1); y++) {
          for (let x = lo(0); x <= hi(0); x++) {
            const inside = [0, 1, 2].every((k) => {
              const a = p[(k + 1) % 3];
              const b = p[(k + 2) % 3];
              return ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / area >= -1e-9;
            });
            if (inside) image[y * S + x] = family;
          }
        }
      }
    });
  });
  console.log('stickers per family on U', count.slice(1).join(' '));
  const name = process.env.SUNMINX_DEPTH ? 'face_perturbed' : 'face';
  writeFileSync(`fit-out/sunminx/${name}.pgm`, Buffer.concat([Buffer.from(`P5\n${S} ${S}\n255\n`), Buffer.from(image)]));
});
