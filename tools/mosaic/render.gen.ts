/**
 * Renders the app's own meshes through the cameras fitted to the product photos (fit.py --cameras), for
 * the layover check (layover.py). Writes <name>.ppm (colour) and <name>.pgm (0 background, 128 plastic,
 * 255 sticker) to fit-out/mosaic/.
 *
 *   npx vitest run -c tools/mosaic/vitest.config.ts render
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/mosaic/render/meshes';
import { FACE_COLORS } from '../../src/mosaic/config';
import { MosaicState } from '../../src/mosaic/state';

interface Camera {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** World -> camera, row-major, OpenCV axes (x right, y down, z forward). */
  readonly R: number[];
  readonly t: number[];
  /** Focal length along x and y. */
  readonly f: number[];
  readonly c: number[];
  /** Face colours to repaint, for the photos that show the other three faces. */
  readonly recolour?: Readonly<Record<string, string>>;
}

const OUT = 'fit-out/mosaic';
/** Mask value of each kind of sticker. */
const FAMILY: Readonly<Record<string, number>> = { corner: 255, petal: 224, edge: 192 };
const LIGHT = new THREE.Vector3(0.35, 0.8, 0.5).normalize();

function render(cam: Camera, root: THREE.Group): void {
  const { width: W, height: H } = cam;
  const rgb = new Uint8Array(W * H * 3).fill(255);
  const mask = new Uint8Array(W * H);
  const depth = new Float64Array(W * H);
  const [r, t] = [cam.R, cam.t];
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as THREE.MeshPhysicalMaterial;
    const sticker = mesh.name.startsWith('sticker-');
    // layover.py scores each family of stickers on its own
    const family = FAMILY[mesh.parent!.name.split('-')[2]] ?? 255;
    let colour = new THREE.Color(material.color);
    const swap = sticker ? cam.recolour?.[`#${colour.getHexString()}`] : undefined;
    if (swap) colour = new THREE.Color(swap);
    colour.convertLinearToSRGB();
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const index = mesh.geometry.index!;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const screen = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const x = r[0] * p.x + r[1] * p.y + r[2] * p.z + t[0];
      const y = r[3] * p.x + r[4] * p.y + r[5] * p.z + t[1];
      const z = r[6] * p.x + r[7] * p.y + r[8] * p.z + t[2];
      screen.set([(cam.f[0] * x) / z + cam.c[0], (cam.f[1] * y) / z + cam.c[1], 1 / z], 3 * i);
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
        shade = 0.75 + 1.1 * Math.max(0, n.dot(LIGHT)) ** 3;
      }
      const col = [colour.r, colour.g, colour.b].map((v) => Math.min(255, Math.round(v * 255 * shade)));
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
          const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          const q = u * az + v * bz + w * cz;
          const at = y * W + x;
          // Stickers sit a hair above the plastic: let them win ties.
          if (q * (sticker ? 1 + 2e-5 : 1) <= depth[at]) continue;
          depth[at] = q * (sticker ? 1 + 2e-5 : 1);
          rgb[3 * at] = col[0];
          rgb[3 * at + 1] = col[1];
          rgb[3 * at + 2] = col[2];
          mask[at] = sticker ? family : 128;
        }
      }
    }
  });

  writeFileSync(`${OUT}/${cam.name}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), rgb]));
  writeFileSync(`${OUT}/${cam.name}.pgm`, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), mask]));
}

/**
 * The photos show one of two opposite corners. The camera is fitted looking at the UFR corner, so for a
 * photo of the other three colours the faces are repainted: that photo's top, front and right colours.
 */
const SHOWN: Readonly<Record<string, readonly [string, string, string]>> = {
  'pm-012165.1534168743': [FACE_COLORS.R, FACE_COLORS.B, FACE_COLORS.U],
  'pm-012165-17199': [FACE_COLORS.L, FACE_COLORS.D, FACE_COLORS.F],
  cubicle: [FACE_COLORS.L, FACE_COLORS.D, FACE_COLORS.F],
};

it('renders the fitted views', async () => {
  const cameras = JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf-8')) as Camera[];
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = MosaicState.solved();
  const hex = (c: string) => `#${new THREE.Color(c).getHexString()}`;
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion));
  for (const cam of cameras) {
    const [top, front, right] = SHOWN[cam.name];
    const recolour = { [hex(FACE_COLORS.U)]: top, [hex(FACE_COLORS.F)]: front, [hex(FACE_COLORS.R)]: right };
    render({ ...cam, recolour }, root);
  }
});
