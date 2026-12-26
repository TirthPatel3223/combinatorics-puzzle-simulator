/**
 * Renders the app's own final meshes (rounded bodies and stickers) face-on and orthographic, headless in
 * Node, for the photo layover (layover.py). Face U is mapped onto a fixed pixel square: x to the right,
 * z down, seen from outside, with x and z in [-EXTENT, EXTENT] model units. Writes to fit-out/gigaminx/:
 *
 *   render_plastic.pgm  0 background, 80 plastic, 255 sticker
 *   render_family.pgm   0 none, then 1-6 the sticker's family in PIECE_KINDS order
 *                       (centre, tcentre, xcentre, edge, wing, corner)
 *
 *   npx vitest run -c tools/gigaminx/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { PIECES, PIECE_KINDS } from '../../src/gigaminx/pieces';
import { buildVisuals } from '../../src/gigaminx/render/meshes';

export const N = 1200;
export const EXTENT = 0.95;
const S = N / (2 * EXTENT);

function raster(): { plastic: Uint8Array; family: Uint8Array } {
  const plastic = new Uint8Array(N * N);
  const family = new Uint8Array(N * N);
  const depth = new Float64Array(N * N).fill(-Infinity);
  const { visuals } = buildVisuals();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  visuals.forEach((v) => {
    v.group.updateMatrixWorld(true);
    const kind = PIECE_KINDS.indexOf(PIECES[v.piece].kind) + 1;
    v.group.children.forEach((obj, idx) => {
      const mesh = obj as THREE.Mesh;
      const isSticker = idx > 0;
      const g = mesh.geometry;
      const pos = g.getAttribute('position');
      const index = g.getIndex();
      const count = index ? index.count : pos.count;
      for (let t = 0; t < count; t += 3) {
        const i0 = index ? index.getX(t) : t;
        const i1 = index ? index.getX(t + 1) : t + 1;
        const i2 = index ? index.getX(t + 2) : t + 2;
        a.fromBufferAttribute(pos, i0);
        b.fromBufferAttribute(pos, i1);
        c.fromBufferAttribute(pos, i2);
        // only what faces up (the U face), down to just below the bevel
        if (a.y < 0.96 || b.y < 0.96 || c.y < 0.96) continue;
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
            plastic[k] = isSticker ? 255 : 80;
            family[k] = isSticker ? kind : 0;
          }
        }
      }
    });
  });
  return { plastic, family };
}

const pgm = (data: Uint8Array) => Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), Buffer.from(data)]);

it('renders face U', () => {
  const { plastic, family } = raster();
  mkdirSync('fit-out/gigaminx', { recursive: true });
  writeFileSync('fit-out/gigaminx/render_plastic.pgm', pgm(plastic));
  writeFileSync('fit-out/gigaminx/render_family.pgm', pgm(family));
});
