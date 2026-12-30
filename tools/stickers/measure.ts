/**
 * How well the stickers of the open puzzle sit on their pieces. Works on the meshes of any engine: a sticker is a patch of
 * triangles with the plastic close beneath it. The facet under it is the plastic that shows from above, up to the middle of the
 * rounded edges round it: that is the black one sees round a sticker. The ideal sticker is that facet with one margin, the median one of the real sticker, taken off all round and
 * its corners left sharp.
 */
import * as THREE from 'three';

/** The middle of the edge of a cube; beside a face at less than a right angle the middle comes sooner. */
const BEND = Math.cos((44 * Math.PI) / 180);
/** The same on curved faces, whose neighbours are not known. */
const CURVED = Math.cos((28 * Math.PI) / 180);
const N = 220;

export interface Laid {
  /** Side of a square as large as the sticker, as a share of the puzzle's radius. */
  size: number;
  /** Median margin, and the least and most along the outline, as shares of `size`. */
  margin: number;
  least: number;
  /** The margins that a fifth of the outline stays below and above: far apart where the sticker is not in the middle. */
  low: number;
  high: number;
  /** How far the ideal sticker reaches beyond the real one (cut corners, or a side that lies too far in), as a share of `size`. */
  short: number;
  /** How far the real one reaches beyond the ideal: a side that lies too far out. */
  over: number;
  /** Share of the ideal sticker's area that is not covered. */
  bare: number;
  /** Where the ideal reaches farthest, the corner of the ideal: its angle in degrees. */
  color: string;
  curved: boolean;
  /** Other stickers on the same facet. */
  shared: boolean;
  times: number;
  /** Outlines for a drawing: the masks, when asked for. */
  mask?: string;
  at: number[];
  normal: number[];
}

interface Soup {
  p: Float64Array;
  n: Float64Array;
  c: string[];
}

function soupOf(meshes: THREE.Mesh[]): Soup {
  const p: number[] = [];
  const n: number[] = [];
  const c: string[] = [];
  const v = new THREE.Vector3();
  for (const m of meshes) {
    const g = m.geometry;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const col = g.getAttribute('color');
    if (!pos || !nor) continue;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const count = g.index ? g.index.count : pos.count;
    const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
    const flip = m.matrixWorld.determinant() < 0;
    const groups = g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }];
    for (const gr of groups) {
      const mat = mats[gr.materialIndex ?? 0] as THREE.MeshPhysicalMaterial | undefined;
      if (!mat || mat.visible === false || (mat.transparent && mat.opacity < 0.15)) continue;
      const own = mat.color ? mat.color.getHexString() : 'none';
      for (let t = gr.start; t < Math.min(gr.start + gr.count, count); t += 3) {
        const ids = [0, 1, 2].map((k) => (g.index ? g.index.getX(t + k) : t + k));
        if (flip) ids.reverse();
        for (const i of ids) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          p.push(v.x, v.y, v.z);
          v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
          n.push(v.x, v.y, v.z);
        }
        if (mat.vertexColors && col) c.push(new THREE.Color(col.getX(ids[0]), col.getY(ids[0]), col.getZ(ids[0])).getHexString());
        else c.push(own);
      }
    }
  }
  return { p: Float64Array.from(p), n: Float64Array.from(n), c };
}

/** Patches of triangles of one colour that share corners. */
function patches(s: Soup, eps: number): number[][] {
  const T = s.c.length;
  const root = Array.from({ length: T }, (_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const seen = new Map<string, number>();
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const o = 9 * t + 3 * k;
    const id = `${s.c[t]}|${Math.round(s.p[o] / eps)},${Math.round(s.p[o + 1] / eps)},${Math.round(s.p[o + 2] / eps)}`;
    const q = seen.get(id);
    if (q === undefined) seen.set(id, t);
    else root[find(t)] = find(q);
  }
  const by = new Map<number, number[]>();
  for (let t = 0; t < T; t++) {
    const r = find(t);
    const l = by.get(r);
    if (l) l.push(t);
    else by.set(r, [t]);
  }
  return [...by.values()];
}

/** Exact distances to the nearest pixel that is not in the mask (Felzenszwalb), and which pixel that is. */
function distance(mask: Uint8Array): { d: Float64Array; at: Int32Array } {
  const INF = 1e12;
  const f = Float64Array.from(mask, (m) => (m ? INF : 0));
  const at = Int32Array.from(mask, (_, i) => i);
  const line = (start: number, step: number) => {
    const v = new Int32Array(N);
    const z = new Float64Array(N + 1);
    const g = new Float64Array(N);
    const from = new Int32Array(N);
    for (let i = 0; i < N; i++) (g[i] = f[start + i * step]), (from[i] = at[start + i * step]);
    let k = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < N; q++) {
      let x: number;
      for (;;) {
        x = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
        if (x > z[k] || k === 0) break;
        k--;
      }
      if (x <= z[k]) x = z[k];
      else k++;
      if (k === 0 && x <= z[0]) k = 0;
      v[k] = q;
      z[k] = k === 0 ? -INF : x;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < N; q++) {
      while (z[k + 1] < q) k++;
      f[start + q * step] = (q - v[k]) ** 2 + g[v[k]];
      at[start + q * step] = from[v[k]];
    }
  };
  for (let x = 0; x < N; x++) line(x, N);
  for (let y = 0; y < N; y++) line(y * N, 1);
  return { d: f.map(Math.sqrt), at };
}

/** The pieces of the puzzle, each as its meshes. */
export function piecesOf(root: THREE.Object3D): THREE.Mesh[][] {
  const out: THREE.Mesh[][] = [];
  const kids = new Map<THREE.Object3D, THREE.Mesh[]>();
  root.updateWorldMatrix(true, true);
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    const list = kids.get(m.parent!);
    if (list) list.push(m);
    else kids.set(m.parent!, [m]);
  });
  for (const [parent, list] of kids) {
    const painted = list.filter((m) => m.geometry.getAttribute('color'));
    const alone = painted.length > 1 && painted.some((m) => m.matrix.elements.some((x, i) => Math.abs(x - painted[0].matrix.elements[i]) > 1e-9));
    const shared = parent === root || painted.length > 4 || alone;
    if (shared) for (const m of list) out.push([m]);
    else out.push(list);
  }
  return out;
}

export function measure(root: THREE.Object3D, masks = false): { laid: Laid[]; pieces: number; bare: boolean } {
  const all = piecesOf(root);
  const box = new THREE.Box3();
  for (const p of all) for (const m of p) box.expandByObject(m);
  const R = box.getSize(new THREE.Vector3()).length() / 2;
  const found = new Map<string, Laid>();
  /** The stickers of every kind of piece. */
  const seen = new Map<string, Laid[]>();
  for (const piece of all) {
    const s = soupOf(piece);
    const T = s.c.length;
    if (!T || T > 400000) continue;
    const normalOf = (t: number): [number, number, number, number] => {
      const o = 9 * t;
      const { p } = s;
      const [ax, ay, az, bx, by, bz] = [p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2], p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]];
      const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const l = Math.hypot(x, y, z);
      return [x / (l || 1), y / (l || 1), z / (l || 1), l / 2];
    };
    const tri = Array.from({ length: T }, (_, t) => normalOf(t));
    // Pieces come in dozens: one of each kind is enough.
    const whole = tri.reduce((sum, t) => sum + t[3], 0);
    const kind = `${T},${Math.round((whole / R / R) * 1e4)}`;
    const before = seen.get(kind);
    if (before) {
      before.forEach((l) => l.times++);
      continue;
    }
    const mine: Laid[] = [];
    seen.set(kind, mine);
    const parts = patches(s, R * 1e-5);
    /** Which way the large flat faces of the piece look. */
    const ways: [number, number, number, number][] = [];
    for (let t = 0; t < T; t++) {
      const [x, y, z, a] = tri[t];
      const o = 9 * t;
      if (!a || [0, 3, 6].some((k) => s.n[o + k] * x + s.n[o + k + 1] * y + s.n[o + k + 2] * z < 0.9999)) continue;
      const same = ways.find((w) => w[0] * x + w[1] * y + w[2] * z > 0.9995);
      if (same) same[3] += a;
      else ways.push([x, y, z, a]);
    }
    const faces = ways.filter((w) => w[3] > 0.02 * whole);
    /** How far a a triangle's points can be from its first corner, with the height of a sticker on top. */
    const reachOf = Float64Array.from({ length: T }, (_, t) => {
      const o = 9 * t;
      const to = (k: number) => Math.hypot(s.p[o + k] - s.p[o], s.p[o + k + 1] - s.p[o + 1], s.p[o + k + 2] - s.p[o + 2]);
      return Math.max(to(3), to(6)) + 0.05 * R;
    });
    interface Patch { tris: number[]; n: THREE.Vector3; area: number; c: THREE.Vector3; box: THREE.Box3; id: number }
    const list: Patch[] = parts.map((tris, id) => {
      const n = new THREE.Vector3();
      const c = new THREE.Vector3();
      const b = new THREE.Box3();
      let area = 0;
      for (const t of tris) {
        const [x, y, z, a] = tri[t];
        n.x += x * a;
        n.y += y * a;
        n.z += z * a;
        area += a;
        for (let k = 0; k < 3; k++) {
          const q = new THREE.Vector3(s.p[9 * t + 3 * k], s.p[9 * t + 3 * k + 1], s.p[9 * t + 3 * k + 2]);
          b.expandByPoint(q);
          c.addScaledVector(q, a / 3);
        }
      }
      return { tris, n, area, c: c.divideScalar(area || 1), box: b, id };
    });
    // A closed solid has no direction; a sticker is a plate.
    const plates = list.filter((l) => l.area > 1e-5 * R * R && l.n.length() > 0.45 * l.area).map((l) => ({ ...l, n: l.n.clone().normalize() }));
    /** Patch of each triangle that is a sticker for sure. */
    const isSticker = new Set<number>();
    const beneath = (l: { tris: number[]; n: THREE.Vector3; id: number }): number => {
      // From the middle of its largest triangles straight in: plastic that faces the same way, close by.
      const tops = l.tris.filter((t) => tri[t][0] * l.n.x + tri[t][1] * l.n.y + tri[t][2] * l.n.z > 0.35).sort((a, b) => tri[b][3] - tri[a][3]).slice(0, 5);
      let hits = 0;
      for (const t of tops) {
        const m = [0, 1, 2].map((k) => (s.p[9 * t + k] + s.p[9 * t + 3 + k] + s.p[9 * t + 6 + k]) / 3);
        const d = tri[t];
        for (let u = 0; u < T; u++) {
          const e = tri[u];
          const along = e[0] * d[0] + e[1] * d[1] + e[2] * d[2];
          if (along < 0.85 || s.c[u] === s.c[t]) continue;
          const o = 9 * u;
          // Too far to the side.
          if (Math.abs(s.p[o] - m[0]) > reachOf[u] || Math.abs(s.p[o + 1] - m[1]) > reachOf[u] || Math.abs(s.p[o + 2] - m[2]) > reachOf[u]) continue;
          const h = ((m[0] - s.p[o]) * e[0] + (m[1] - s.p[o + 1]) * e[1] + (m[2] - s.p[o + 2]) * e[2]) / along;
          if (h < 1e-6 * R || h > 0.05 * R) continue;
          const q = [m[0] - h * d[0], m[1] - h * d[1], m[2] - h * d[2]];
          let inside = true;
          for (let k = 0; k < 3 && inside; k++) {
            const a = o + 3 * k;
            const b = o + 3 * ((k + 1) % 3);
            const [ex, ey, ez] = [s.p[b] - s.p[a], s.p[b + 1] - s.p[a + 1], s.p[b + 2] - s.p[a + 2]];
            const [vx, vy, vz] = [q[0] - s.p[a], q[1] - s.p[a + 1], q[2] - s.p[a + 2]];
            if ((ey * vz - ez * vy) * e[0] + (ez * vx - ex * vz) * e[1] + (ex * vy - ey * vx) * e[2] < -1e-9) inside = false;
          }
          if (inside) {
            hits++;
            break;
          }
        }
      }
      return tops.length ? hits / tops.length : 0;
    };
    const stickers = plates.filter((l) => l.tris.length < 60000 && beneath(l) >= 0.5);
    for (const l of stickers) isSticker.add(l.id);
    const patchAt = new Int32Array(T);
    parts.forEach((tris, id) => tris.forEach((t) => (patchAt[t] = id)));
    for (const l of stickers) {
      const n = l.n;
      const u = new THREE.Vector3().crossVectors(Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), n).normalize();
      const w = new THREE.Vector3().crossVectors(n, u);
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      let flat = 0;
      let bent = 1;
      // The rim of a flat sticker may be turned down; a curved one has no large flat part.
      let level = 0;
      for (const t of l.tris) {
        for (let k = 0; k < 3; k++) {
          const o = 9 * t + 3 * k;
          const x = s.p[o] * u.x + s.p[o + 1] * u.y + s.p[o + 2] * u.z;
          const y = s.p[o] * w.x + s.p[o + 1] * w.y + s.p[o + 2] * w.z;
          [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
        }
        const along = tri[t][0] * n.x + tri[t][1] * n.y + tri[t][2] * n.z;
        if (along > 0.35) {
          flat += tri[t][3] * along;
          if (along > 0.996) level += tri[t][3] * along;
          if (tri[t][3] > 0.002 * l.area) bent = Math.min(bent, along);
        }
      }
      const size = Math.sqrt(flat);
      if (size < 0.012 * R) continue;
      const key = [Math.round((flat / R / R) * 3e4), Math.round((Math.max(x1 - x0, y1 - y0) / R) * 0)].join();
      const old = found.get(key);
      if (old) {
        old.times++;
        mine.push(old);
        continue;
      }
      // The outline of a rounded corner needs room: the picture is a quarter wider than the sticker on each side.
      const span = Math.max(x1 - x0, y1 - y0) * 1.5;
      const h = span / N;
      const [ox, oy] = [(x0 + x1 - span) / 2, (y0 + y1 - span) / 2];
      const far = -1e9;
      const plastic = new Float64Array(N * N).fill(far);
      const [px, py, pz] = [new Float64Array(N * N), new Float64Array(N * N), new Float64Array(N * N)];
      const S = new Uint8Array(N * N);
      const others = new Uint8Array(N * N);
      const top = new Float64Array(N * N).fill(far);
      const [sx, sy, sz] = [new Float64Array(N * N), new Float64Array(N * N), new Float64Array(N * N)];
      for (let t = 0; t < T; t++) {
        const isMine = patchAt[t] === l.id;
        const e = tri[t];
        if (e[0] * n.x + e[1] * n.y + e[2] * n.z < 0.02 || !e[3]) continue;
        const X = [0, 0, 0];
        const Y = [0, 0, 0];
        const Z = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          const o = 9 * t + 3 * k;
          X[k] = (s.p[o] * u.x + s.p[o + 1] * u.y + s.p[o + 2] * u.z - ox) / h - 0.5;
          Y[k] = (s.p[o] * w.x + s.p[o + 1] * w.y + s.p[o + 2] * w.z - oy) / h - 0.5;
          Z[k] = s.p[o] * n.x + s.p[o + 1] * n.y + s.p[o + 2] * n.z;
        }
        const [i0, i1] = [Math.max(0, Math.ceil(Math.min(...X))), Math.min(N - 1, Math.floor(Math.max(...X)))];
        const [j0, j1] = [Math.max(0, Math.ceil(Math.min(...Y))), Math.min(N - 1, Math.floor(Math.max(...Y)))];
        if (i0 > i1 || j0 > j1) continue;
        const det = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
        if (Math.abs(det) < 1e-12) continue;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const b1 = ((i - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (j - Y[0])) / det;
          const b2 = ((X[1] - X[0]) * (j - Y[0]) - (i - X[0]) * (Y[1] - Y[0])) / det;
          const b0 = 1 - b1 - b2;
          if (b0 < -1e-9 || b1 < -1e-9 || b2 < -1e-9) continue;
          const at = j * N + i;
          const z = b0 * Z[0] + b1 * Z[1] + b2 * Z[2];
          const own = isSticker.has(patchAt[t]);
          const [buf, bx, by, bz] = own ? [top, sx, sy, sz] : [plastic, px, py, pz];
          if (own && !isMine) {
            others[at] = 1;
            continue;
          }
          if (z <= buf[at]) continue;
          buf[at] = z;
          if (own) S[at] = 1;
          const o = 9 * t;
          bx[at] = b0 * s.n[o] + b1 * s.n[o + 3] + b2 * s.n[o + 6];
          by[at] = b0 * s.n[o + 1] + b1 * s.n[o + 4] + b2 * s.n[o + 7];
          bz[at] = b0 * s.n[o + 2] + b1 * s.n[o + 5] + b2 * s.n[o + 8];
        }
      }
      let area = 0;
      for (let i = 0; i < N * N; i++) area += S[i];
      if (area < 60) continue;
      const curved = bent < 0.985 && level < 0.6 * flat;
      const notS = Uint8Array.from(S, (x) => 1 - x);
      const near = distance(notS);
      // The facet: from under the sticker outwards while the plastic goes on level, and does not bend away.
      const F = new Uint8Array(N * N);
      const todo: number[] = [];
      const beside = curved ? [] : faces.filter((w) => w[0] * n.x + w[1] * n.y + w[2] * n.z < 0.995);
      for (let i = 0; i < N * N; i++) if (S[i] && plastic[i] > far) (F[i] = 1), todo.push(i);
      const fits = (i: number): boolean => {
        if (plastic[i] === far) return false;
        const k = near.at[i];
        // The rim of a flat sticker may be shaded aslant.
        const [ax, ay, az] = curved ? [sx[k], sy[k], sz[k]] : [n.x, n.y, n.z];
        const l2 = Math.hypot(px[i], py[i], pz[i]) * Math.hypot(ax, ay, az) || 1;
        const own = (px[i] * ax + py[i] * ay + pz[i] * az) / l2;
        if (own < (curved ? CURVED : BEND)) return false;
        const l1 = Math.hypot(px[i], py[i], pz[i]);
        return beside.every((w) => (px[i] * w[0] + py[i] * w[1] + pz[i] * w[2]) / l1 < own);
      };
      let shared = false;
      while (todo.length) {
        const i = todo.pop()!;
        const [x, y] = [i % N, (i / N) | 0];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [a, b] = [x + dx, y + dy];
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          const j = b * N + a;
          if (F[j] || !fits(j) || Math.abs(plastic[j] - plastic[i]) > (curved ? 2.5 : 1.5) * h) continue;
          F[j] = 1;
          if (others[j]) shared = true;
          todo.push(j);
        }
      }
      // Seams between triangles leave pin holes.
      for (let i = N + 1; i < N * N - N - 1; i++) if (!F[i] && F[i - 1] + F[i + 1] + F[i - N] + F[i + N] >= 3) F[i] = 1;
      if (shared) {
        // Several on one facet: each has the part that is nearest to it.
        const dOther = distance(Uint8Array.from(others, (x) => 1 - x)).d;
        for (let i = 0; i < N * N; i++) if (F[i] && !S[i] && dOther[i] < near.d[i]) F[i] = 0;
      }
      const inF = distance(F);
      const rim: number[] = [];
      for (let i = N; i < N * N - N; i++) if (S[i] && !(S[i - 1] && S[i + 1] && S[i - N] && S[i + N])) rim.push(inF.d[i]);
      rim.sort((a, b) => a - b);
      if (rim.length < 12) continue;
      const mid = rim[rim.length >> 1];
      let [short, over, open, ideal] = [0, 0, 0, 0];
      const I = Uint8Array.from(inF.d, (d) => (d >= mid - 0.5 ? 1 : 0));
      const toI = distance(Uint8Array.from(I, (x) => 1 - x)).d;
      for (let i = 0; i < N * N; i++) {
        if (I[i]) {
          ideal++;
          if (!S[i]) {
            open++;
            short = Math.max(short, near.d[i]);
          }
        }
        if (S[i]) over = Math.max(over, toI[i]);
      }
      const unit = h / size;
      const r = (x: number) => Math.round(x * 1000) / 1000;
      let mask: string | undefined;
      if (masks) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = N;
        const g = cv.getContext('2d')!;
        const img = g.createImageData(N, N);
        for (let i = 0; i < N * N; i++) {
          const y = N - 1 - ((i / N) | 0);
          const o = 4 * (y * N + (i % N));
          const [a, b, c] = S[i] ? (I[i] ? [90, 190, 255] : [255, 160, 0]) : I[i] ? [255, 40, 60] : F[i] ? [40, 40, 44] : plastic[i] > far ? [150, 150, 156] : [235, 235, 238];
          [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]] = [a, b, c, 255];
        }
        g.putImageData(img, 0, 0);
        mask = cv.toDataURL('image/png');
      }
      const laid: Laid = { size: r(size / R), margin: r(mid * unit), least: r(rim[Math.floor(rim.length * 0.03)] * unit), low: r(rim[Math.floor(rim.length * 0.2)] * unit), high: r(rim[Math.floor(rim.length * 0.8)] * unit), short: r(Math.max(0, short - 1) * unit), over: r(Math.max(0, over - 1) * unit), bare: r(open / Math.max(1, ideal)), color: s.c[l.tris[0]], curved, shared, times: 1, mask, at: l.c.toArray().map(r), normal: n.toArray().map(r) };
      found.set(key, laid);
      mine.push(laid);
      if (found.size > 60) break;
    }
    if (found.size > 60) break;
  }
  return { laid: [...found.values()], pieces: all.length, bare: !found.size };
}
