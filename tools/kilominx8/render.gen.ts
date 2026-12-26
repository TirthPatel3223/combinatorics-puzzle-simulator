/**
 * Renders the app's own final meshes (rounded bodies and stickers) face-on and orthographic, headless in
 * Node, for the photo layover (layover.py). Face U is mapped onto a fixed pixel square, seen from outside and
 * flat side up as the photos show their face, with image coordinates in [-EXTENT, EXTENT] model units. Also
 * two deliberately wrong models, which the layover must score clearly lower. Writes to fit-out/kilominx-8x8/:
 *
 *   render.pgm           0 background, 80 grooves and the black star, 160 flat plastic of the coloured
 *                        pieces (what the stickerless puzzle shows in colour), 255 sticker
 *   family.pgm           1-18: the piece kind at each pixel, in PIECE_KINDS order
 *   render_planes.pgm    its three flat cuts 1.3 mm nearer the face
 *   render_cone.pgm      its cone 1.5° narrower
 *
 *   npx vitest run -c tools/kilominx8/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { MM } from '../../src/kilominx8/config';
import { PIECE_KINDS, isStickered } from '../../src/kilominx8/pieces';
import { CUTS, buildShapes } from '../../src/kilominx8/render/csg';
import { Kilominx8Visuals } from '../../src/kilominx8/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';

const DIR = 'fit-out/kilominx-8x8';
const N = 1200;
const EXTENT = 0.8;
const S = N / (2 * EXTENT);

function raster({ kinds }: Kilominx8Visuals): { image: Uint8Array; family: Uint8Array } {
  const image = new Uint8Array(N * N);
  const family = new Uint8Array(N * N);
  const depth = new Float64Array(N * N).fill(-Infinity);
  const matrix = new THREE.Matrix4();
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { kind, body, stickers } of kinds) {
    const code = PIECE_KINDS.indexOf(kind.kind) + 1;
    [body, ...stickers].forEach((mesh, m) => {
      const pos = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex()!;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        for (let t = 0; t < index.count; t += 3) {
          corners.forEach((v, k) => v.fromBufferAttribute(pos, index.getX(t + k)).applyMatrix4(matrix));
          // only what is near the U face
          if (corners.some((v) => v.y < 0.84)) continue;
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
              if (z <= depth[k]) continue;
              depth[k] = z;
              family[k] = code;
              // a sticker of the face in view stands above it; the neighbours' show only past the rim
              const flat = isStickered(kind.kind) && z > 1 - 0.3 * MM;
              image[k] = m > 0 && z > 1 ? 255 : flat ? 160 : 80;
            }
          }
        }
      }
    });
  }
  return { image, family };
}

const pgm = (data: Uint8Array) => Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), Buffer.from(data)]);

it('renders face U', async () => {
  const wasm = await loadManifoldKernel();
  mkdirSync(DIR, { recursive: true });
  const models = {
    render: CUTS,
    render_planes: { ...CUTS, planes: CUTS.planes.map((d) => d + 1.3 * MM) },
    render_cone: { ...CUTS, angle: CUTS.angle - (1.5 * Math.PI) / 180 },
  };
  for (const [name, cuts] of Object.entries(models)) {
    const { image, family } = raster(new Kilominx8Visuals(buildShapes(wasm, cuts)));
    writeFileSync(`${DIR}/${name}.pgm`, pgm(image));
    if (name === 'render') writeFileSync(`${DIR}/family.pgm`, pgm(family));
  }
});
