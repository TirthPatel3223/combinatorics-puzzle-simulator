/**
 * Face-on orthographic render of the app's own meshes (solved), mapping the F face [-1,1]^2 onto a
 * 1000 x 1000 image, for the photo layover (layover.py).
 *
 *   npx vitest run -c tools/dreidel/vitest.config.ts render
 *
 * Writes face.ppm (colour), face_mask.pgm (0 backdrop, 128 plastic, 255 sticker) and face_kind.pgm
 * (the piece kind of every sticker pixel) to fit-out/limcube-dreidel/. `S`, the sticker margin and
 * gap can be overridden with DREIDEL_MARGIN_MM (sticker inset) to test how the border width scores.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Mat3, type Vec3, mat3Vec } from '../../src/puzzle/vec';
import type { ManifoldToplevel } from 'manifold-3d';
import { FACE_COLORS, LOOK } from '../../src/dreidel/config';
import { type DreidelModel, buildModel } from '../../src/dreidel/pieces';
import { DEFAULT_FILLET, type ShapeLook, buildShape } from '../../src/dreidel/render/csg';
import { loadManifoldKernel } from '../../src/render/manifold';

const OUT = 'fit-out/limcube-dreidel';
const S = 1000;
const KINDS = ['core', 'centre', 'kite', 'cap', 'wing', 'bit'];

/** DREIDEL_SWEEP="inset:gap:corner:outerBevel,..." renders several margin sets into fit-out/limcube-dreidel/sweep_<tag>. */
const SWEEP = (process.env.DREIDEL_SWEEP ?? '').split(',').filter(Boolean);

it('renders the front face', async () => {
  const wasm = await loadManifoldKernel();
  const model = buildModel();
  const looks = SWEEP.length
    ? SWEEP.map((s) => {
        const [i, g, c, o] = s.split(':').map(Number);
        return { tag: `sweep_${s.replace(/:/g, '_')}`, look: { stickerInsetMm: i, gapMm: g, stickerCornerMm: c, outerEdgeBevelMm: o } };
      })
    : [{ tag: '', look: { stickerInsetMm: LOOK.stickerInsetMm, gapMm: LOOK.gapMm, stickerCornerMm: LOOK.stickerCornerMm, outerEdgeBevelMm: LOOK.outerEdgeBevelMm } }];
  for (const { tag, look } of looks) renderOne(wasm, model, tag, look);
}, 600000);

function renderOne(wasm: ManifoldToplevel, model: DreidelModel, tag: string, look: ShapeLook) {
  const OUTD = tag ? `${OUT}/${tag}` : OUT;
  mkdirSync(OUTD, { recursive: true });
  const built = model.shapes.map((s) => buildShape(wasm, s, DEFAULT_FILLET, look));
  const rgb = new Uint8Array(S * S * 3).fill(255);
  const mask = new Uint8Array(S * S);
  const kind = new Uint8Array(S * S);
  const depth = new Float32Array(S * S).fill(-Infinity);
  const light: Vec3 = [0.25, 0.4, 0.88];
  const tri = (p: Vec3[], n: Vec3, color: number[], id: number, k: number) => {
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
        const w = [0, 1, 2].map((q) => {
          const a = pts[(q + 1) % 3];
          const b = pts[(q + 2) % 3];
          return ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
        });
        if (w[0] < -1e-9 || w[1] < -1e-9 || w[2] < -1e-9) continue;
        const z = w[0] * pts[0][2] + w[1] * pts[1][2] + w[2] * pts[2][2];
        const at = y * S + x;
        if (z <= depth[at]) continue;
        depth[at] = z;
        mask[at] = id;
        kind[at] = id === 255 ? k : 0;
        for (let c = 0; c < 3; c++) rgb[3 * at + c] = Math.min(255, color[c] * shade);
      }
    }
  };
  const hex = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  rgb.fill(14);
  mask.fill(128);
  depth.fill(-1);
  for (const piece of model.pieces) {
    const g = built[piece.shape];
    const m: Mat3 = piece.home;
    const k = KINDS.indexOf(piece.kind) + 1;
    const draw = (pos: Float32Array, idx: Uint32Array, color: number[], id: number) => {
      for (let t = 0; t < idx.length; t += 3) {
        const p = [0, 1, 2].map((q) => mat3Vec(m, [pos[3 * idx[t + q]], pos[3 * idx[t + q] + 1], pos[3 * idx[t + q] + 2]]));
        if (p.every((v) => v[2] < 0.5)) continue;
        const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
        const v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
        const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n) || 1;
        tri(p as Vec3[], [n[0] / l, n[1] / l, n[2] / l], color, id, k);
      }
    };
    draw(g.body.positions, g.body.indices, [34, 34, 38], 128);
    for (const s of g.stickers) {
      const st = piece.stickers.find((x) => x.face === s.face)!;
      draw(s.positions, s.indices, hex(FACE_COLORS[st.color]), 255);
    }
  }
  const head = (magic: string) => Buffer.from(`${magic}\n${S} ${S}\n255\n`);
  writeFileSync(`${OUTD}/face.ppm`, Buffer.concat([head('P6'), Buffer.from(rgb)]));
  writeFileSync(`${OUTD}/face_mask.pgm`, Buffer.concat([head('P5'), Buffer.from(mask)]));
  writeFileSync(`${OUTD}/face_kind.pgm`, Buffer.concat([head('P5'), Buffer.from(kind)]));
  writeFileSync(`${OUT}/kinds.txt`, KINDS.join('\n'));
}
