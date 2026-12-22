/**
 * Does the engine make the half-turned position of shop photo 6573? Searches short sequences of the
 * engine's own turns for the one whose render agrees best with the photo (colour by colour, corner
 * squares included). turned_prep.py writes the input.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { FACE_COLORS } from '../../src/ajmorphix/config';
import { FACE_NAMES } from '../../src/ajmorphix/geometry';
import { formatMove, nameTurn } from '../../src/ajmorphix/notation';
import { PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import { buildShapeCsg } from '../../src/ajmorphix/render/csg';
import { AjMorphixModel, AjMorphixState } from '../../src/ajmorphix/state';
import { loadManifoldKernel } from '../../src/render/manifold';

const J = JSON.parse(readFileSync('fit-out/aj-clover/turned.json', 'utf8')) as { W: number; H: number; cls: number[]; R: number[]; D: number; f: number; cx: number; cy: number };

/** Class image (0 plastic or background, 1..4 face colour) through the camera, with a shift and spin of the whole view. */
function raster(st: AjMorphixState, meshes: Mesh[][], k: number, dx: number, dy: number): Uint8Array {
  const W = Math.floor(J.W * k), H = Math.floor(J.H * k);
  const out = new Uint8Array(W * H), z = new Float32Array(W * H).fill(Infinity), R = J.R;
  PIECES.forEach((p, id) => {
    const m = st.matrix(id);
    const Q = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => R[3 * i] * m[j] + R[3 * i + 1] * m[3 + j] + R[3 * i + 2] * m[6 + j]));
    for (const g of meshes[p.shape]) {
      const cls = g.face < 0 ? 0 : p.colors[SHAPES[p.shape].faces.indexOf(g.face)] + 1;
      const n = g.pos.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = g.pos[3 * i], b = g.pos[3 * i + 1], c = g.pos[3 * i + 2];
        const w = Q[6] * a + Q[7] * b + Q[8] * c + J.D;
        X[i] = k * (J.f * (Q[0] * a + Q[1] * b + Q[2] * c) / w + J.cx + dx); Y[i] = k * (J.f * (Q[3] * a + Q[4] * b + Q[5] * c) / w + J.cy + dy); Z[i] = w - (cls ? 0.004 : 0);
      }
      for (let t = 0; t < g.idx.length; t += 3) {
        const a = g.idx[t], b = g.idx[t + 1], c = g.idx[t + 2];
        const ar = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
        if (ar > -1e-9) continue; // back face (image y points down)
        const x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X[a], X[b], X[c]) - 0.5));
        const y0 = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(Y[a], Y[b], Y[c]) - 0.5));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const u = ((X[b] - px) * (Y[c] - py) - (X[c] - px) * (Y[b] - py)) / ar, v = ((X[c] - px) * (Y[a] - py) - (X[a] - px) * (Y[c] - py)) / ar, w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const d = u * Z[a] + v * Z[b] + w * Z[c];
          if (d < z[y * W + x]) { z[y * W + x] = d; out[y * W + x] = cls; }
        }
      }
    }
  });
  return out;
}
interface Mesh { face: number; pos: Float32Array; idx: Uint32Array }

function dice(img: Uint8Array, k: number): number {
  const W = Math.floor(J.W * k), H = Math.floor(J.H * k); let hit = 0, tot = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = J.cls[Math.floor((y + 0.5) / k) * J.W + Math.floor((x + 0.5) / k)]; if (c === 255) continue;
    const r = img[y * W + x]; if (c) tot++; if (r) tot++; if (c && c === r) hit += 2;
  }
  return hit / tot;
}

it('finds the turns behind the half-turned photo', async () => {
  const wasm = await loadManifoldKernel(), model = new AjMorphixModel();
  const meshes = SHAPES.map((_, i) => { const b = buildShapeCsg(wasm, i, null); return [{ face: -1, pos: b.body.positions, idx: b.body.indices }, ...b.stickers.map((s) => ({ face: s.face, pos: s.positions, idx: s.indices }))]; });
  const t0 = Date.now(), k = 0.5, solved = AjMorphixState.solved(model);
  const score = (s: AjMorphixState, dx = 0, dy = 0, q = k) => dice(raster(s, meshes, q, dx, dy), q);
  console.log('solved position against this photo', score(solved).toFixed(3));
  const found: { s: AjMorphixState; names: string; v: number }[] = [];
  const scan = (s: AjMorphixState, names: string, left: number) => {
    for (const a of s.freeAxes()) for (const st of s.stops(a, 1)) {
      const n = s.clone(); n.apply(st.turn);
      const name = `${names} ${formatMove(nameTurn(s, st.turn, 1))}`;
      found.push({ s: n, names: name.trim(), v: score(n) });
      if (left > 1) scan(n, name, left - 1);
    }
  };
  scan(solved, '', 2);
  found.sort((p, q) => q.v - p.v);
  console.log(`${found.length} positions of one or two turns; best`, found.slice(0, 5).map((f) => `${f.v.toFixed(3)} ${f.names}`), `${Date.now() - t0} ms`);
  const best = found[0];
  let fine = { v: 0, dx: 0, dy: 0 };
  for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) { const v = score(best.s, dx, dy, 1); if (v > fine.v) fine = { v, dx, dy }; }
  console.log('best', best.names, 'dice at full resolution', fine);
  const q = 5, img = raster(best.s, meshes, q, fine.dx, fine.dy), W = J.W * q, H = J.H * q, rgb = new Uint8Array(W * H * 3).fill(25);
  img.forEach((c, i) => { if (c) { const h = FACE_COLORS[FACE_NAMES[c - 1]]; rgb[3 * i] = h >> 16; rgb[3 * i + 1] = (h >> 8) & 255; rgb[3 * i + 2] = h & 255; } });
  writeFileSync('fit-out/aj-clover/turned.ppm', Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), Buffer.from(rgb)]));
}, 120000);
