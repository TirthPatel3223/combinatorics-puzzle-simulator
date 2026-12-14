/**
 * Face-on orthographic render of the app's own meshes (solved), mapping the F face [-1,1]^2 onto a
 * 1000 x 1000 image, for the photo layover (layover.py).
 *
 *   npx vitest run -c tools/skewby-extreme/vitest.config.ts render
 *
 * Writes face.ppm (colour) and face_mask.pgm (0 hole, 128 plastic, 255 sticker) to
 * fit-out/skewby-extreme/, and prints the shapes' volumes and component counts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { mat3Vec, type Mat3, type Vec3 } from '../../src/puzzle/vec';
import { COLORS, SHADOW_R } from '../../src/skewbyextreme/config';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/skewbyextreme/render/csg';

const OUT = 'fit-out/skewby-extreme';
const S = 1000;

it('renders the front face', async () => {
  mkdirSync(OUT, { recursive: true });
  const wasm = await loadManifold();
  const model = buildModel();
  const t0 = performance.now();
  const geos = model.shapes.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
  console.log('build ms', Math.round(performance.now() - t0));
  geos.forEach((g, i) =>
    console.log(model.shapes[i].kind, 'volume', g.volume.toFixed(4), 'tris', g.body.indices.length / 3, 'stickers', g.stickers.map((s) => `${s.face}:${s.indices.length / 3}`).join(' ')),
  );
  const rgb = new Uint8Array(S * S * 3).fill(255);
  const mask = new Uint8Array(S * S);
  const depth = new Float32Array(S * S).fill(-Infinity);
  const light: Vec3 = [0.25, 0.4, 0.88];
  const tri = (p: Vec3[], n: Vec3, color: number[], id: number) => {
    const pts = p.map((v) => [((v[0] + 1) / 2) * S, ((1 - v[1]) / 2) * S, v[2]]);
    const area = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[2][0] - pts[0][0]) * (pts[1][1] - pts[0][1]);
    if (Math.abs(area) < 1e-9) return;
    const shade = id === 255 ? 1 : 0.55 + 0.9 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
    const x0 = Math.max(0, Math.floor(Math.min(...pts.map((q) => q[0]))));
    const x1 = Math.min(S - 1, Math.ceil(Math.max(...pts.map((q) => q[0]))));
    const y0 = Math.max(0, Math.floor(Math.min(...pts.map((q) => q[1]))));
    const y1 = Math.min(S - 1, Math.ceil(Math.max(...pts.map((q) => q[1]))));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w = [0, 1, 2].map((k) => {
          const a = pts[(k + 1) % 3];
          const b = pts[(k + 2) % 3];
          return ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
        });
        if (w[0] < -1e-9 || w[1] < -1e-9 || w[2] < -1e-9) continue;
        const z = w[0] * pts[0][2] + w[1] * pts[1][2] + w[2] * pts[2][2];
        const at = y * S + x;
        if (z <= depth[at]) continue;
        depth[at] = z;
        mask[at] = id;
        for (let c = 0; c < 3; c++) rgb[3 * at + c] = Math.min(255, color[c] * shade);
      }
    }
  };
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  // The black inside of the puzzle, seen through the gaps between pieces.
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = ((x + 0.5) / S) * 2 - 1;
      const py = 1 - ((y + 0.5) / S) * 2;
      const r2 = SHADOW_R * SHADOW_R - px * px - py * py;
      const at = y * S + x;
      // Beyond the ball, a gap looks into the dark inside of the puzzle.
      depth[at] = r2 > 0 ? Math.sqrt(r2) : -1;
      mask[at] = 128;
      rgb.set([14, 14, 16], 3 * at);
    }
  }
  for (const piece of model.pieces) {
    const g = geos[piece.shape];
    const m: Mat3 = piece.home;
    const draw = (pos: Float32Array, idx: Uint32Array, color: number[], id: number) => {
      for (let t = 0; t < idx.length; t += 3) {
        const p = [0, 1, 2].map((k) => mat3Vec(m, [pos[3 * idx[t + k]], pos[3 * idx[t + k] + 1], pos[3 * idx[t + k] + 2]]));
        if (p.every((v) => v[2] < 0.5)) continue;
        const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
        const v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
        const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n) || 1;
        draw3(p, [n[0] / l, n[1] / l, n[2] / l], color, id);
      }
    };
    const draw3 = (p: Vec3[], n: Vec3, color: number[], id: number) => tri(p, n, color, id);
    draw(g.body.positions, g.body.indices, [34, 34, 38], 128);
    for (const s of g.stickers) {
      const sticker = piece.stickers.find((x) => x.face === s.face)!;
      draw(s.positions, s.indices, hex(COLORS[sticker.color]), 255);
    }
  }
  const head = (magic: string) => Buffer.from(`${magic}\n${S} ${S}\n255\n`);
  writeFileSync(`${OUT}/face.ppm`, Buffer.concat([head('P6'), Buffer.from(rgb)]));
  writeFileSync(`${OUT}/face_mask.pgm`, Buffer.concat([head('P5'), Buffer.from(mask)]));
});
