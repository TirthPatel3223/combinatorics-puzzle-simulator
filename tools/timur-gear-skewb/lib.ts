/**
 * Software renderer and optimiser for the layover (fit.gen.ts, layover.gen.ts): the model's own meshes
 * seen through a pinhole camera, as masks of stickers and silhouette that can be compared with the
 * photos' masks (prep.py).
 */

import { readFileSync } from 'node:fs';
import type { PieceMesh } from '../../src/timurgearskewb/render/solids';

export interface Gray {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array;
}

export function loadPgm(path: string): Gray {
  const buf = readFileSync(path);
  let pos = 0;
  const token = () => {
    while (buf[pos] === 0x20 || buf[pos] === 0x0a) pos++;
    let s = '';
    while (buf[pos] !== 0x20 && buf[pos] !== 0x0a) s += String.fromCharCode(buf[pos++]);
    return s;
  };
  token();
  const w = Number(token());
  const h = Number(token());
  token();
  pos++;
  return { w, h, data: new Uint8Array(buf.subarray(pos, pos + w * h)) };
}

/** [azimuth, elevation, roll (radians), distance, focal length (px), cx, cy] */
export type CamParams = number[];

export interface Cam {
  readonly R: number[];
  readonly t: number[];
  readonly f: number;
  readonly cx: number;
  readonly cy: number;
}

/** Camera looking at the origin from direction (az, el), with the world up `up` (+1 or -1 along y). */
export function camera(p: CamParams, up: 1 | -1): Cam {
  const [az, el, roll, D, f, cx, cy] = p;
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const z = dir.map((v) => -v);
  const upv = [0, up, 0];
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a: number[]) => {
    const l = Math.hypot(...a);
    return a.map((v) => v / l);
  };
  let x = norm(cross(z, upv));
  let y = cross(z, x);
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const x2 = x.map((v, i) => c * v + s * y[i]);
  const y2 = y.map((v, i) => -s * x[i] + c * y[i]);
  x = x2;
  y = y2;
  return { R: [...x, ...y, ...z], t: [0, 0, D], f, cx, cy };
}

export const FAMILIES = ['star', 'corner', 'cap', 'edgeTab', 'block'] as const;

export interface Raster {
  /** Sticker family per pixel, 1 + index into FAMILIES, 0 for none. */
  readonly fam: Uint8Array;
  readonly stk: Uint8Array;
  readonly sil: Uint8Array;
  readonly depth: Float64Array;
}

/** Mesh triangles to draw: positions (world) and indices, and whether they are stickers. */
export interface Tris {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  readonly sticker: boolean;
  readonly family: number;
}

export function trisOf(meshes: readonly PieceMesh[]): Tris[] {
  const out: Tris[] = [];
  for (const m of meshes) {
    out.push({ ...m.body, sticker: false, family: 0 });
    for (const s of m.stickers) out.push({ positions: s.positions, indices: s.indices, sticker: true, family: 1 + FAMILIES.indexOf(s.kind) });
    if (m.gear) {
      out.push({ ...m.gear.body, sticker: false, family: 0 });
      for (const s of m.gear.stickers) out.push({ positions: s.positions, indices: s.indices, sticker: true, family: 1 + FAMILIES.indexOf(s.kind) });
    }
  }
  return out;
}

export function rasterize(tris: readonly Tris[], cam: Cam, W: number, H: number): Raster {
  const depth = new Float64Array(W * H).fill(-Infinity);
  const stk = new Uint8Array(W * H);
  const sil = new Uint8Array(W * H);
  const fam = new Uint8Array(W * H);
  const { R, t, f, cx, cy } = cam;
  for (const m of tris) {
    const n = m.positions.length / 3;
    const sx = new Float64Array(n);
    const sy = new Float64Array(n);
    const sz = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const X = m.positions[3 * i];
      const Y = m.positions[3 * i + 1];
      const Z = m.positions[3 * i + 2];
      const x = R[0] * X + R[1] * Y + R[2] * Z + t[0];
      const y = R[3] * X + R[4] * Y + R[5] * Z + t[1];
      const z = R[6] * X + R[7] * Y + R[8] * Z + t[2];
      sx[i] = (f * x) / z + cx;
      sy[i] = (f * y) / z + cy;
      sz[i] = 1 / z;
    }
    const k = m.sticker ? 1 + 2e-5 : 1;
    for (let q = 0; q < m.indices.length; q += 3) {
      const a = m.indices[q];
      const b = m.indices[q + 1];
      const c = m.indices[q + 2];
      const area = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sy[b] - sy[a]) * (sx[c] - sx[a]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c])));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c])));
      const y0 = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c])));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const u = ((sx[b] - px) * (sy[c] - py) - (sy[b] - py) * (sx[c] - px)) / area;
          const v = ((sx[c] - px) * (sy[a] - py) - (sy[c] - py) * (sx[a] - px)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          const d = (u * sz[a] + v * sz[b] + w * sz[c]) * k;
          const at = y * W + x;
          if (d <= depth[at]) continue;
          depth[at] = d;
          stk[at] = m.sticker ? 255 : 0;
          fam[at] = m.sticker ? m.family : 0;
          sil[at] = 255;
        }
      }
    }
  }
  return { fam, stk, sil, depth };
}

/** Box blur (twice), radius r. */
export function blur(a: Uint8Array, W: number, H: number, r: number): Float32Array {
  let src = Float32Array.from(a, (v) => v / 255);
  for (let pass = 0; pass < 2; pass++) {
    const tmp = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += src[y * W + Math.min(W - 1, Math.max(0, x))];
      for (let x = 0; x < W; x++) {
        tmp[y * W + x] = acc / (2 * r + 1);
        acc += src[y * W + Math.min(W - 1, x + r + 1)] - src[y * W + Math.max(0, x - r)];
      }
    }
    const out = new Float32Array(W * H);
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (let y = 0; y < H; y++) {
        out[y * W + x] = acc / (2 * r + 1);
        acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
      }
    }
    src = out;
  }
  return src;
}

/** Soft Dice of two blurred masks. */
export function softDice(a: Float32Array, b: Float32Array): number {
  let inter = 0;
  let sa = 0;
  let sb = 0;
  for (let i = 0; i < a.length; i++) {
    inter += Math.min(a[i], b[i]);
    sa += a[i];
    sb += b[i];
  }
  return (2 * inter) / (sa + sb + 1e-9);
}

export function dice(a: Uint8Array, b: Uint8Array): { dice: number; iou: number } {
  let inter = 0;
  let sa = 0;
  let sb = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] > 127;
    const y = b[i] > 127;
    if (x) sa++;
    if (y) sb++;
    if (x && y) inter++;
  }
  return { dice: (2 * inter) / (sa + sb + 1e-9), iou: inter / (sa + sb - inter + 1e-9) };
}

/** Pattern search: move one parameter at a time by +-step, halve the steps when nothing improves. */
export function patternSearch(
  p0: number[],
  steps: number[],
  loss: (p: number[]) => number,
  rounds: number,
  minShrink = 0.02,
): { p: number[]; loss: number } {
  let p = [...p0];
  let best = loss(p);
  let st = [...steps];
  for (let r = 0; r < rounds; r++) {
    let improved = false;
    for (let i = 0; i < p.length; i++) {
      if (st[i] === 0) continue;
      for (const dir of [1, -1]) {
        const q = [...p];
        q[i] += dir * st[i];
        const l = loss(q);
        if (l < best - 1e-9) {
          best = l;
          p = q;
          improved = true;
          break;
        }
      }
    }
    if (!improved) {
      st = st.map((s) => s * 0.5);
      if (st.every((s, i) => s <= steps[i] * minShrink)) break;
    }
  }
  return { p, loss: best };
}
