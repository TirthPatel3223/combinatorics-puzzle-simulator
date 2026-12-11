/**
 * Renders the app's own meshes for the layover check (layover.py), with a plain software rasteriser:
 *
 *  - face-<F|U|R>: orthographic, face-on, [-1, 1]^2 -> 600 × 600 px;
 *  - view-<photo>: through the pinhole camera fitted to that photo (fit.py / gapfit.py), in the state
 *    the photo shows.
 *
 * Writes <name>.ppm (colour) and <name>.pgm (0 background, 128 plastic, 255 sticker) to
 * fit-out/grilles-2/.
 *
 *   npx vitest run -c tools/grilles2/vitest.config.ts render
 */

import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_COLORS } from '../../src/grilles2/config';
import { parseSequence } from '../../src/grilles2/notation';
import { type PieceVisual, buildShapes, buildVisuals, groupPlacement } from '../../src/grilles2/render/meshes';
import { GrillesState } from '../../src/grilles2/state';

const OUT = 'fit-out/grilles-2';
/** Principal point and size of the shop-photo screenshots (see photos.py). */
const PP = [398.5, 354];
const SIZE = [1512, 787];
const LIGHT = new THREE.Vector3(0.35, 0.8, 0.5).normalize();

/** World point -> [pixel x, pixel y, depth key (larger is nearer)]. */
type Projection = (p: THREE.Vector3) => [number, number, number];

/** Rodrigues vector -> row-major rotation. */
function rodrigues(v: number[]): number[] {
  const angle = Math.hypot(v[0], v[1], v[2]);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...v).normalize(), angle);
  const e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
  return [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]];
}

function pinhole(cam: number[]): Projection {
  const r = rodrigues(cam.slice(0, 3));
  const [tx, ty, tz, f] = cam.slice(3);
  return (p) => {
    const x = r[0] * p.x + r[1] * p.y + r[2] * p.z + tx;
    const y = r[3] * p.x + r[4] * p.y + r[5] * p.z + ty;
    const z = r[6] * p.x + r[7] * p.y + r[8] * p.z + tz;
    return [(f * x) / z + PP[0], (f * y) / z + PP[1], 1 / z];
  };
}

/** Face-on views, oriented like photos.rectify. */
const ORTHO: Readonly<Record<string, Projection>> = {
  F: (p) => [(p.x + 1) * 300, (1 - p.y) * 300, p.z + 4],
  U: (p) => [(p.x + 1) * 300, (p.z + 1) * 300, p.y + 4],
  R: (p) => [(1 - p.z) * 300, (1 - p.y) * 300, p.x + 4],
};

function render(name: string, [W, H]: number[], project: Projection, root: THREE.Group, recolour: Record<string, string> = {}): void {
  const rgb = new Uint8Array(W * H * 3).fill(255);
  const mask = new Uint8Array(W * H);
  const depth = new Float64Array(W * H);
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as THREE.MeshPhysicalMaterial;
    const sticker = mesh.name.startsWith('sticker-');
    let colour = new THREE.Color(material.color);
    const swap = sticker ? recolour[`#${colour.getHexString()}`] : undefined;
    if (swap) colour = new THREE.Color(swap);
    colour.convertLinearToSRGB();
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const index = mesh.geometry.index!;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const screen = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      screen.set(project(p), 3 * i);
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
          const px = x + 0.5;
          const py = y + 0.5;
          const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
          const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          // Stickers sit a hair above the plastic: let them win ties.
          const q = (u * az + v * bz + w * cz) * (sticker ? 1 + 2e-5 : 1);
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

const hex = (c: string) => `#${new THREE.Color(c).getHexString()}`;

/** Repaint the three visible faces for a photo of another corner of the solved cube. */
const shown = (up: string, front: string, right: string) => ({
  [hex(FACE_COLORS.U)]: up,
  [hex(FACE_COLORS.F)]: front,
  [hex(FACE_COLORS.R)]: right,
});

/** What each photo shows: the turns from solved, and which colours face the camera. */
const SHOTS: Readonly<Record<string, { moves: string; recolour?: Record<string, string> }>> = {
  'zii-solved-a': { moves: '' },
  'zii-solved-b': { moves: '', recolour: shown(FACE_COLORS.D, FACE_COLORS.L, FACE_COLORS.B) },
  // one deep turn of the front-top-right corner, then its tip the same way
  'zii-turned-a': { moves: 'UFR ufr' },
  'zii-turned-b': { moves: 'UFR ufr' },
};

it('renders the face-on and fitted views', async () => {
  const fit = JSON.parse(readFileSync(`${OUT}/fit.json`, 'utf-8')) as { cameras: Record<string, number[]> };
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const pose = (v: readonly PieceVisual[], moves: string) => {
    const state = GrillesState.solved();
    for (const m of moves ? parseSequence(moves) : []) state.apply(m);
    v.forEach((visual, i) => groupPlacement(i, state.pose(i), visual.group.quaternion));
  };

  pose(visuals, '');
  for (const [face, projection] of Object.entries(ORTHO)) render(`face-${face}`, [600, 600], projection, root);
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (!fit.cameras[name]) continue;
    pose(visuals, shot.moves);
    render(`view-${name}`, SIZE, pinhole(fit.cameras[name]), root, shot.recolour);
  }
});
