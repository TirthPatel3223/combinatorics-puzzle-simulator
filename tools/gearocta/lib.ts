import { mat3Mul, type Mat3, type Vec3 } from '../../src/puzzle/vec';
import { CORNER_SLOTS, EDGE_SLOTS } from '../../src/gearocta/geometry';
import { FACES, PIECES, faceAt } from '../../src/gearocta/pieces';
import type { GearOctaGeometry, PartGeometry } from '../../src/gearocta/render/solids';
import type { GearOctaState } from '../../src/gearocta/state';
import { mat3Vec } from '../../src/puzzle/vec';

export interface Tri3 { p: Float32Array; n: Float32Array; color: number; /** 0 body, 1 corner, 2 edge, 3 face sticker */ kind: number }
/** Every triangle of the puzzle in a state, in the frame x = R, y = U, z = F. `turn` rotates the listed pieces (part of a move). */
export function triangles(geo: GearOctaGeometry, st: GearOctaState, turn?: (id: number, m: Mat3) => Mat3, carrierTurn?: (kind: 'corner' | 'edge', slot: number) => Mat3 | null): Tri3[] {
  const out: Tri3[] = [];
  const add = (idx: Uint32Array, pos: Float32Array, nor: Float32Array | Vec3, m: Mat3, color: number, kind: number) => {
    const p = new Float32Array(idx.length * 3), n = new Float32Array(idx.length * 3);
    for (let i = 0; i < idx.length; i++) {
      const v = idx[i] * 3;
      p.set(mat3Vec(m, [pos[v], pos[v + 1], pos[v + 2]]), 3 * i);
      n.set(mat3Vec(m, nor instanceof Float32Array ? [nor[v], nor[v + 1], nor[v + 2]] : nor), 3 * i);
    }
    out.push({ p, n, color, kind });
  };
  const part = (g: PartGeometry, m: Mat3, home: Mat3, kind: number) => {
    add(g.body.indices, g.body.positions, g.body.normals, m, 0x141416, 0);
    for (const s of g.stickers) add(s.indices, s.positions, s.normal, m, FACES[faceAt(mat3Vec(home, s.normal))].color, kind);
  };
  const solved = PIECES.map((p) => p);
  for (const p of solved) {
    let m = st.matrix(p.id);
    if (turn) m = turn(p.id, m);
    const g = p.kind === 'corner' ? geo.cornerGear : p.kind === 'edge' ? geo.edgeGear : geo.face;
    part(g, m, homeOf(p.id), p.kind === 'corner' ? 1 : p.kind === 'edge' ? 2 : 3);
  }
  CORNER_SLOTS.forEach((s, i) => { const t = carrierTurn?.('corner', i); part(geo.cornerCarrier, t ? mat3Mul(t, s.frame) : s.frame, s.frame, 0); });
  EDGE_SLOTS.forEach((s, i) => { const t = carrierTurn?.('edge', i); part(geo.edgeCarrier, t ? mat3Mul(t, s.frame) : s.frame, s.frame, 0); });
  return out;
}
import { FACE_SLOTS } from '../../src/gearocta/geometry';
export function homeOf(id: number): Mat3 {
  const p = PIECES[id];
  return (p.kind === 'corner' ? CORNER_SLOTS : p.kind === 'edge' ? EDGE_SLOTS : FACE_SLOTS)[p.home].frame;
}

/** Pinhole z-buffer. `q` maps a model point to camera coordinates (x right, y down, z away). Returns RGB and the kind of each pixel. */
export function raster(tris: Tri3[], W: number, H: number, cam: (p: Vec3) => Vec3, px: (c: Vec3) => [number, number], rot: (n: Vec3) => Vec3) {
  const z = new Float32Array(W * H).fill(Infinity), rgb = new Uint8Array(W * H * 3).fill(255), kind = new Uint8Array(W * H).fill(255);
  const L = (() => { const l = [-0.35, -0.8, -0.6]; const k = Math.hypot(...l); return l.map((v) => v / k); })();
  for (const t of tris) {
    const base = [(t.color >> 16) & 255, (t.color >> 8) & 255, t.color & 255];
    for (let i = 0; i < t.p.length; i += 9) {
      const c = [0, 3, 6].map((o) => cam([t.p[i + o], t.p[i + o + 1], t.p[i + o + 2]]));
      const s = c.map(px);
      const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[1][1] - s[0][1]) * (s[2][0] - s[0][0]);
      if (Math.abs(area) < 1e-9) continue;
      const nn = [0, 3, 6].map((o) => rot([t.n[i + o], t.n[i + o + 1], t.n[i + o + 2]]));
      const x0 = Math.max(0, Math.ceil(Math.min(s[0][0], s[1][0], s[2][0]))), x1 = Math.min(W - 1, Math.floor(Math.max(s[0][0], s[1][0], s[2][0])));
      const y0 = Math.max(0, Math.ceil(Math.min(s[0][1], s[1][1], s[2][1]))), y1 = Math.min(H - 1, Math.floor(Math.max(s[0][1], s[1][1], s[2][1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w0 = ((s[1][0] - x) * (s[2][1] - y) - (s[1][1] - y) * (s[2][0] - x)) / area, w1 = ((s[2][0] - x) * (s[0][1] - y) - (s[2][1] - y) * (s[0][0] - x)) / area, w2 = 1 - w0 - w1;
        if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
        const d = 1 / (w0 / c[0][2] + w1 / c[1][2] + w2 / c[2][2]);
        const o = y * W + x;
        if (d >= z[o]) continue;
        z[o] = d; kind[o] = t.kind;
        const n = [0, 1, 2].map((k) => w0 * nn[0][k] + w1 * nn[1][k] + w2 * nn[2][k]); const l = Math.hypot(...n) || 1;
        const dif = Math.max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l);
        const hz = (n[2] * -1) / l, hx = n[0] / l, hy = n[1] / l;
        const spec = t.kind ? 0 : 150 * Math.pow(Math.max(0, (L[0] * hx + L[1] * hy - (L[2] - 1) * hz) / 1.75), 18);
        for (let k = 0; k < 3; k++) rgb[3 * o + k] = Math.min(255, base[k] * (t.kind ? 0.82 + 0.2 * dif : 0.6 + 1.6 * dif) + spec);
      }
    }
  }
  return { rgb, kind };
}
