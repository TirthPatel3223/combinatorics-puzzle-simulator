/**
 * Renders the app's own meshes through the cameras fitted to the photos (fit.py, fit_shop.py), for the
 * layover (layover.py). Writes <name>.ppm (colour) and <name>.pgm (0 background, 128 plastic,
 * 255 sticker) to fit-out/dayan-7x7-skewb/.
 *
 *   npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts render
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { FACE_COLORS } from '../../src/dayan7skewb/config';
import { buildVisuals, groupPlacement } from '../../src/dayan7skewb/render/meshes';
import { Dayan7SkewbState } from '../../src/dayan7skewb/state';

interface Camera {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** World -> camera, row-major, OpenCV axes (x right, y down, z forward), then focal lengths and centre. */
  readonly R: number[];
  readonly t: number[];
  readonly f: number[];
  readonly c: number[];
}

const OUT = 'fit-out/dayan-7x7-skewb';
const LIGHT = new THREE.Vector3(0.35, 0.8, 0.5).normalize();

/** The colour of each face in the photos (the layover compares sticker masks, so this only tints the sheet). */
const SHOWN: Readonly<Record<string, { faces: Record<string, string>; body: string }>> = {
  // blue top, orange left, grey-white right; black plastic
  'museum-black': { faces: { '+y': '#1f4fd0', '+z': '#ff8a1f', '+x': '#9a9a96' }, body: '#101012' },
  // white top, green left, red right; clear plastic
  'museum-clear': { faces: { '+y': '#e8e8ea', '+z': '#0a8a4a', '+x': '#cc2020' }, body: '#a9b8c4' },
  // green top, cream left, orange right; pale stickerless plastic
  'cubicle-stickerless': { faces: { '+y': '#3fc15a', '+z': '#e9e6d6', '+x': '#ff6a00' }, body: '#d9d6c6' },
};
const KINDS = ['tip', 'corner', 'edge', 'centre', 'bar', 'square'];

function render(cam: Camera, root: THREE.Group): void {
  const { width: W, height: H } = cam;
  const rgb = new Uint8Array(W * H * 3).fill(255);
  const mask = new Uint8Array(W * H);
  const kind = new Uint8Array(W * H);
  const depth = new Float64Array(W * H).fill(-Infinity);
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const shown = SHOWN[cam.name];
  root.updateMatrixWorld(true);

  /** Pixel position and nearness (bigger is nearer) of a world point, or null if not drawn. */
  const project = (v: THREE.Vector3): [number, number, number] | null => {
    const [r, t] = [cam.R, cam.t];
    const x = r[0] * v.x + r[1] * v.y + r[2] * v.z + t[0];
    const y = r[3] * v.x + r[4] * v.y + r[5] * v.z + t[1];
    const z = r[6] * v.x + r[7] * v.y + r[8] * v.z + t[2];
    return [(cam.f[0] * x) / z + cam.c[0], (cam.f[1] * y) / z + cam.c[1], 1 / z];
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const sticker = mesh.name.startsWith('sticker-');
    const kindOf = KINDS.indexOf((mesh.parent?.name ?? '').split('-')[2]) + 1;
    const face = sticker ? mesh.name.slice('sticker-'.length) : '';
    const material = mesh.material as THREE.MeshPhysicalMaterial;
    const colour = new THREE.Color(sticker ? (shown.faces[face] ?? material.color) : (shown.body ?? material.color));
    colour.convertLinearToSRGB();
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const index = mesh.geometry.index;
    const count = index ? index.count : pos.count;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const screen = Array.from({ length: pos.count }, (_, i) => project(p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)));
    for (let k = 0; k < count; k += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => (index ? index.getX(k + j) : k + j));
      const [A, B, C] = [screen[a], screen[b], screen[c]];
      if (!A || !B || !C) continue;
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      let shade = 1;
      if (!sticker) {
        const n = p.fromBufferAttribute(nor, a).applyMatrix3(normalMatrix).normalize();
        shade = 0.8 + 1.1 * Math.max(0, n.dot(LIGHT)) ** 3;
      }
      const col = [colour.r, colour.g, colour.b].map((v) => Math.min(255, Math.round(v * 255 * shade)));
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / area;
          const v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          // Stickers sit a hair above the plastic: let them win ties.
          const q = (u * A[2] + v * B[2] + w * C[2]) * (sticker ? 1 + 2e-5 : 1);
          const at = y * W + x;
          if (q <= depth[at]) continue;
          depth[at] = q;
          rgb[3 * at] = col[0];
          rgb[3 * at + 1] = col[1];
          rgb[3 * at + 2] = col[2];
          mask[at] = sticker ? 255 : 128;
          kind[at] = sticker ? kindOf : 0;
        }
      }
    }
  });

  writeFileSync(`${OUT}/${cam.name}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), rgb]));
  writeFileSync(`${OUT}/${cam.name}.pgm`, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), mask]));
  writeFileSync(`${OUT}/${cam.name}.kind.pgm`, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), kind]));
}

it('renders the fitted views', () => {
  const cameras = JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf-8')) as Camera[];
  const { root, visuals } = buildVisuals();
  for (const cam of cameras) {
    const state = Dayan7SkewbState.solved();
    visuals.forEach((v, i) => groupPlacement(state.pose(i), v.group.quaternion));
    render(cam, root);
  }
});
