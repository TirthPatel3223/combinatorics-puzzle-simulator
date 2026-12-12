/**
 * Face-on orthographic renders of the app's own meshes (solved), for the layover check (layover.py).
 * For each face writes <face>.ppm (colour) and <face>.pgm (0 background, 128 plastic, 255 sticker) to
 * fit-out/bubbloid445/, at PPU pixels per model unit with MARGIN units of backdrop all round. The face
 * rectangle starts at (MARGIN, MARGIN) * PPU, the same frame layover.py rectifies photos into.
 *
 *   npx vitest run -c tools/bubbloid445/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { loadManifoldKernel } from '../../src/render/manifold';
import { HALF } from '../../src/bubbloid4x4x5/geometry';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/bubbloid4x4x5/render/meshes';
import { BubbloidState } from '../../src/bubbloid4x4x5/state';

const OUT = 'fit-out/bubbloid445';
const PPU = 100;
const MARGIN = 0.25;
const LIGHT = new THREE.Vector3(0.2, 0.3, 1).normalize();

/** Face -> (screen x axis, screen y axis, depth axis), as signed unit vectors in the puzzle frame. */
const VIEWS = {
  // The 4×5 face towards the viewer: x right, y up.
  F: { u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], width: 2 * HALF[0], height: 2 * HALF[1] },
  R: { u: [0, 0, -1], v: [0, 1, 0], w: [1, 0, 0], width: 2 * HALF[2], height: 2 * HALF[1] },
  // The 4×4 face looked at from above, front edge at the bottom.
  U: { u: [1, 0, 0], v: [0, 0, -1], w: [0, 1, 0], width: 2 * HALF[0], height: 2 * HALF[2] },
} as const;

function render(name: keyof typeof VIEWS, root: THREE.Group): void {
  const view = VIEWS[name];
  const W = Math.round((view.width + 2 * MARGIN) * PPU);
  const H = Math.round((view.height + 2 * MARGIN) * PPU);
  const rgb = new Uint8Array(W * H * 3).fill(255);
  const mask = new Uint8Array(W * H);
  const depth = new Float64Array(W * H).fill(-Infinity);
  const dot = (a: readonly number[], p: THREE.Vector3) => a[0] * p.x + a[1] * p.y + a[2] * p.z;
  const light = new THREE.Vector3(...view.u).multiplyScalar(LIGHT.x)
    .add(new THREE.Vector3(...view.v).multiplyScalar(LIGHT.y))
    .add(new THREE.Vector3(...view.w).multiplyScalar(LIGHT.z));
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as THREE.MeshPhysicalMaterial;
    const sticker = mesh.name.startsWith('sticker-');
    const colour = new THREE.Color(material.color).convertLinearToSRGB();
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const index = mesh.geometry.index!;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const screen = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      screen.set([(dot(view.u, p) + view.width / 2 + MARGIN) * PPU, (view.height / 2 + MARGIN - dot(view.v, p)) * PPU, dot(view.w, p)], 3 * i);
    }
    for (let k = 0; k < index.count; k += 3) {
      const [a, b, c] = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
      const [ax, ay, az] = [screen[3 * a], screen[3 * a + 1], screen[3 * a + 2]];
      const [bx, by, bz] = [screen[3 * b], screen[3 * b + 1], screen[3 * b + 2]];
      const [cx, cy, cz] = [screen[3 * c], screen[3 * c + 1], screen[3 * c + 2]];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      let shade = 1;
      if (!sticker) {
        const n = p.fromBufferAttribute(nor, a).applyMatrix3(normalMatrix).normalize();
        shade = 0.75 + 1.1 * Math.max(0, n.dot(light.clone().normalize())) ** 3;
      }
      const col = [colour.r, colour.g, colour.b].map((v) => Math.min(255, Math.round(v * 255 * shade)));
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((bx - x - 0.5) * (cy - y - 0.5) - (by - y - 0.5) * (cx - x - 0.5)) / area;
          const v = ((cx - x - 0.5) * (ay - y - 0.5) - (cy - y - 0.5) * (ax - x - 0.5)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          const q = u * az + v * bz + w * cz + (sticker ? 1e-4 : 0);
          const at = y * W + x;
          if (q <= depth[at]) continue;
          depth[at] = q;
          rgb.set(col, 3 * at);
          mask[at] = sticker ? 255 : 128;
        }
      }
    }
  });
  writeFileSync(`${OUT}/${name}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), rgb]));
  writeFileSync(`${OUT}/${name}.pgm`, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), mask]));
}

it('renders the faces face-on', async () => {
  mkdirSync(OUT, { recursive: true });
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = BubbloidState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion, v.group.position));
  for (const name of Object.keys(VIEWS) as (keyof typeof VIEWS)[]) render(name, root);
});
