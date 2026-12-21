/**
 * Renders the app's own final meshes (rounded bodies and stickers) face-on and orthographic, headless in
 * Node, for the photo layover (layover.py). Face U is mapped onto a fixed pixel square: x to the right,
 * z down, seen from outside, with x and z in [-EXTENT, EXTENT] model units. Also a deliberately wrong
 * model, its cuts 3° too narrow, which the layover must score clearly lower. Writes to fit-out/kilominx/:
 *
 *   render.pgm, render_wrong.pgm   0 background, 80 plastic, 255 sticker
 *
 *   npx vitest run -c tools/kilominx/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { CUT_ANGLE } from '../../src/kilominx/config';
import { buildShapes } from '../../src/kilominx/render/csg';
import { buildVisuals } from '../../src/kilominx/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';

const N = 1200;
const EXTENT = 0.8;
const S = N / (2 * EXTENT);

function raster(root: THREE.Object3D): Uint8Array {
  const image = new Uint8Array(N * N);
  const depth = new Float64Array(N * N).fill(-Infinity);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    // the stickers of the face in view; the neighbours' show only as slivers past the rim
    const isSticker = mesh.name === 'sticker-U';
    const g = mesh.geometry;
    const pos = g.getAttribute('position');
    const index = g.getIndex();
    const count = index ? index.count : pos.count;
    for (let t = 0; t < count; t += 3) {
      const [i0, i1, i2] = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k));
      a.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
      // only what is near the U face
      if (a.y < 0.8 || b.y < 0.8 || c.y < 0.8) continue;
      const P = [a, b, c].map((p) => [N / 2 + p.x * S, N / 2 + p.z * S, p.y]);
      const minX = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0])));
      const maxX = Math.min(N - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
      const minY = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1])));
      const maxY = Math.min(N - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
      const det = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]);
      if (Math.abs(det) < 1e-12) continue;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const l0 = ((P[1][1] - P[2][1]) * (px - P[2][0]) + (P[2][0] - P[1][0]) * (py - P[2][1])) / det;
          const l1 = ((P[2][1] - P[0][1]) * (px - P[2][0]) + (P[0][0] - P[2][0]) * (py - P[2][1])) / det;
          const l2 = 1 - l0 - l1;
          if (l0 < -1e-9 || l1 < -1e-9 || l2 < -1e-9) continue;
          const z = l0 * P[0][2] + l1 * P[1][2] + l2 * P[2][2];
          const k = y * N + x;
          if (z <= depth[k] + (isSticker ? 1e-7 : 0)) continue;
          depth[k] = z;
          image[k] = isSticker ? 255 : 80;
        }
      }
    }
  });
  return image;
}

const pgm = (data: Uint8Array) => Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), Buffer.from(data)]);

it('renders face U', async () => {
  const wasm = await loadManifoldKernel();
  mkdirSync('fit-out/kilominx', { recursive: true });
  for (const [name, cut] of [['render', CUT_ANGLE], ['render_wrong', CUT_ANGLE - (3 * Math.PI) / 180]] as const) {
    writeFileSync(`fit-out/kilominx/${name}.pgm`, pgm(raster(buildVisuals(buildShapes(wasm, cut)).root)));
  }
});
