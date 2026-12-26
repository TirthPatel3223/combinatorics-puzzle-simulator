/**
 * Renders the app's own final meshes (rounded bodies and stickers) face-on and orthographic, headless in
 * Node, for the photo layover (layover.py). Face U is mapped onto the canonical face of faces.py (x
 * right, y down on the page, a vertex at the bottom) on a fixed pixel square. Writes to
 * fit-out/petaminx/:
 *
 *   render_plastic.pgm  0 background, 80 plastic, 255 sticker
 *   render_family.pgm   0 none, then 1-18 the sticker's family in PIECE_KINDS order
 *   outlines.json       sticker outlines of face U for the configured depths and for each depth moved by
 *                       ±0.012 (layover.py scores them too, to show the fit is sharp)
 *
 *   npx vitest run -c tools/petaminx/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { CUTS, type Cuts } from '../../src/petaminx/config';
import { PIECE_KINDS, buildPieces } from '../../src/petaminx/pieces';
import { PetaminxVisuals, stickerOutline } from '../../src/petaminx/render/meshes';

const DIR = 'fit-out/petaminx';
const N = 1800;
const SPAN = 1.7;
const S = N / SPAN;

function raster(): { plastic: Uint8Array; family: Uint8Array } {
  const plastic = new Uint8Array(N * N);
  const family = new Uint8Array(N * N);
  const depth = new Float64Array(N * N).fill(-Infinity);
  const { kinds } = new PetaminxVisuals();
  const matrix = new THREE.Matrix4();
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { kind, body, stickers } of kinds) {
    const code = PIECE_KINDS.indexOf(kind.kind) + 1;
    [body, ...stickers].forEach((mesh, m) => {
      const isSticker = m > 0;
      const pos = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex();
      const count = index ? index.count : pos.count;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        for (let t = 0; t < count; t += 3) {
          corners.forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(t + k) : t + k).applyMatrix4(matrix));
          // only what faces up (the U face), down to just below the bevel
          if (corners.some((v) => v.y < 0.96)) continue;
          // turned half round on the page, so that U's pentagon has its vertex at the bottom
          const P = corners.map((v) => [N / 2 - v.x * S, N / 2 - v.z * S, v.y]);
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
              family[k] = isSticker ? code : 0;
            }
          }
        }
      }
    });
  }
  return { plastic, family };
}

/** Face U's sticker outlines for other depths, in the canonical face's coordinates. */
function outlines(depths: Cuts): [number, number][][] | null {
  const out: [number, number][][] = [];
  for (const p of buildPieces(depths)) {
    for (const s of p.stickers) {
      if (s.face !== 0) continue;
      const ol = stickerOutline(s, p.kind);
      if (!ol) return null;
      out.push(ol.points.map((q) => [+(-q[0]).toFixed(5), +(-q[2]).toFixed(5)] as [number, number]));
    }
  }
  return out;
}

const pgm = (data: Uint8Array) => Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), Buffer.from(data)]);

it('renders face U', () => {
  const { plastic, family } = raster();
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/render_plastic.pgm`, pgm(plastic));
  writeFileSync(`${DIR}/render_family.pgm`, pgm(family));
  const variants: Record<string, [number, number][][]> = {};
  const add = (name: string, cuts: Cuts) => {
    const list = outlines(cuts);
    if (list) variants[name] = list;
  };
  add('chosen', CUTS);
  CUTS.forEach((_, i) => {
    for (const d of [-0.012, 0.012]) {
      add(`c${i + 1} ${d > 0 ? '+' : '-'}0.012`, CUTS.map((v, j) => (i === j ? v + d : v)) as unknown as Cuts);
    }
  });
  add('all +0.012', CUTS.map((v) => v + 0.012) as unknown as Cuts);
  add('all -0.012', CUTS.map((v) => v - 0.012) as unknown as Cuts);
  // each photo's own measurement (fitlines.py), to score the other photo with: neither is then in its fit
  add('Y only', [0.855, 0.7815, 0.7088, 0.6359]);
  add('G only', [0.8599, 0.786, 0.7123, 0.6383]);
  writeFileSync(`${DIR}/outlines.json`, JSON.stringify(variants));
});
