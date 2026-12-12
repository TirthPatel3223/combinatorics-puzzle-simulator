/**
 * Face-on orthographic render of the app's own meshes (solved), in the same canonical face frame that
 * tools/discrete-pyraminx/rectify.py uses for photos: 600 x 600 px, face centre at (300, 300), 270 px per face
 * circumradius, the face's top tip up.
 *
 *   FACES=F:U,U:F npx vitest run -c tools/discrete-pyraminx/vitest.config.ts render
 *
 * FACES lists "<face as the tip opposite it>:<tip that points up>". Writes face_<tip>_<up>.ppm (colour) and
 * ..._mask.pgm (0 background, 128 dark plastic or gap, 255 coloured plastic) to fit-out/discrete-pyraminx/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { type Mat3, type Vec3, cross, dot, mat3Vec, normalize, scale, sub } from '../../src/puzzle/vec';
import { HALVES, TIPS, TIP_POS, type TipName, cellMatrix, halfMatrix, CELL_HOME } from '../../src/discretepyraminx/geometry';
import { buildVisuals, cellGeometry, halfGeometry, shadowGeometry } from '../../src/discretepyraminx/render/meshes';
import { CORE_R } from '../../src/discretepyraminx/config';
import { DiscreteState } from '../../src/discretepyraminx/state';

const OUT = 'fit-out/discrete-pyraminx';
const S = 600;
const CX = 300;
const PX = 270 / (Math.sqrt(8) / Math.sqrt(3)); // px per model unit

interface Tri {
  p: Vec3[];
  n: Vec3;
  c: [number, number, number];
}

function trisOf(geo: THREE.BufferGeometry, m: Mat3): Tri[] {
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color');
  const out: Tri[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const p = [0, 1, 2].map((k) => mat3Vec(m, [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)] as Vec3));
    const n = normalize(cross(sub(p[1], p[0]), sub(p[2], p[0])));
    out.push({ p, n, c: [col.getX(i), col.getY(i), col.getZ(i)] });
  }
  return out;
}

const toSrgb = (v: number) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));

it('renders the faces', () => {
  mkdirSync(OUT, { recursive: true });
  const faces = (process.env.FACES ?? 'F:U').split(',').map((s) => s.split(':') as [TipName, TipName]);
  const state = DiscreteState.solved();
  const IDENT: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const all: Tri[] = [];
  HALVES.forEach((h) => all.push(...trisOf(halfGeometry(h.id), halfMatrix(h.id, state.halves[h.id]))));
  state.cells.forEach((id, o) => all.push(...trisOf(cellGeometry(id), cellMatrix(CELL_HOME.findIndex((c) => c === id), o))));
  const shadow = trisOf(shadowGeometry(), IDENT);
  void buildVisuals;

  for (const [tip, up] of faces) {
    const z = normalize(scale(TIP_POS[tip], -1));
    const upv = TIP_POS[up];
    const y = normalize(sub(upv, scale(z, dot(upv, z))));
    const x = cross(y, z);
    const rows: Mat3 = [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]];
    const rgb = new Uint8Array(S * S * 3).fill(255);
    const mask = new Uint8Array(S * S);
    const depth = new Float32Array(S * S).fill(-Infinity);
    const light: Vec3 = [0.25, 0.4, 0.88];
    const raster = (tris: Tri[], dark: boolean) => {
      for (const t of tris) {
        const q = t.p.map((v) => mat3Vec(rows, v));
        const n = mat3Vec(rows, t.n);
        if (n[2] <= 0) continue; // back face
        const pts = q.map((v) => [CX + PX * v[0], CX - PX * v[1], v[2]]);
        const area = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[2][0] - pts[0][0]) * (pts[1][1] - pts[0][1]);
        if (Math.abs(area) < 1e-9) continue;
        const shade = 0.55 + 0.7 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
        const lum = Math.max(...t.c);
        const sticker = !dark && lum > 0.25;
        const x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[0]))));
        const x1 = Math.min(S - 1, Math.ceil(Math.max(...pts.map((p) => p[0]))));
        const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1]))));
        const y1 = Math.min(S - 1, Math.ceil(Math.max(...pts.map((p) => p[1]))));
        for (let yy = y0; yy <= y1; yy++)
          for (let xx = x0; xx <= x1; xx++) {
            const px = xx + 0.5;
            const py = yy + 0.5;
            const w = [0, 1, 2].map((k) => {
              const a = pts[(k + 1) % 3];
              const b = pts[(k + 2) % 3];
              return ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
            });
            if (w[0] < -1e-9 || w[1] < -1e-9 || w[2] < -1e-9) continue;
            const zz = w[0] * pts[0][2] + w[1] * pts[1][2] + w[2] * pts[2][2];
            const at = yy * S + xx;
            if (zz <= depth[at]) continue;
            depth[at] = zz;
            mask[at] = sticker ? 255 : 128;
            for (let c = 0; c < 3; c++) rgb[3 * at + c] = Math.min(255, toSrgb(Math.min(1, t.c[c] * shade)));
          }
      }
    };
    raster(shadow, true);
    // the core ball: a dark disc
    for (let yy = 0; yy < S; yy++)
      for (let xx = 0; xx < S; xx++) {
        const dx = (xx + 0.5 - CX) / PX;
        const dy = (CX - (yy + 0.5)) / PX;
        const r2 = CORE_R * CORE_R - dx * dx - dy * dy;
        if (r2 <= 0) continue;
        const at = yy * S + xx;
        const zz = Math.sqrt(r2);
        if (zz <= depth[at]) continue;
        depth[at] = zz;
        mask[at] = 128;
        rgb.set([14, 14, 16], 3 * at);
      }
    raster(all, false);
    const head = (magic: string) => Buffer.from(`${magic}\n${S} ${S}\n255\n`);
    const name = `${OUT}/face_${tip}_${up}`;
    writeFileSync(`${name}.ppm`, Buffer.concat([head('P6'), Buffer.from(rgb)]));
    writeFileSync(`${name}_mask.pgm`, Buffer.concat([head('P5'), Buffer.from(mask)]));
    console.log('wrote', name);
  }
  void TIPS;
});
