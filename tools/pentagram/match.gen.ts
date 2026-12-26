/** Which turns give the jumbled puzzle of a photo? Scores every short jumbled sequence by how well its face colours
 * explain the photo's (mutual information), through the camera of jumbled_photo.py.
 *   npx vitest run --disable-console-intercept -c tools/pentagram/vitest.config.ts match */
import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { formatMove, nameTurn } from '../../src/pentagram/notation';
import { PIECES, SHAPES } from '../../src/pentagram/pieces';
import { PentagramModel, PentagramState } from '../../src/pentagram/state';
import { mat3Vec } from '../../src/puzzle/vec';

it('matches', () => {
  const c = JSON.parse(readFileSync('fit-out/pentagram/jumbled.json', 'utf8')) as { R: number[]; t: number[]; f: number; cx: number; cy: number; W: number; H: number; label: number[]; sure: number[] };
  const model = new PentagramModel();
  const N = c.W * c.H;
  const depth = new Float32Array(N);
  const id = new Int8Array(N);
  const score = (s: PentagramState): number => {
    depth.fill(Infinity); id.fill(-1);
    PIECES.forEach((p, i) => {
      const m = s.matrix(i);
      const shape = SHAPES[p.shape];
      const v = shape.poly.vertices.map((x) => { const q = mat3Vec(m, x); const z = c.R[6] * q[0] + c.R[7] * q[1] + c.R[8] * q[2] + c.t[2]; return [(c.f * (c.R[0] * q[0] + c.R[1] * q[1] + c.R[2] * q[2] + c.t[0])) / z + c.cx, (c.f * (c.R[3] * q[0] + c.R[4] * q[1] + c.R[5] * q[2] + c.t[1])) / z + c.cy, z]; });
      shape.poly.faces.forEach((f) => {
        const st = shape.stickers.findIndex((k) => Math.abs(k.polygon[0][0] * f.plane.n[0] + k.polygon[0][1] * f.plane.n[1] + k.polygon[0][2] * f.plane.n[2] - f.plane.d) < 1e-9 && f.plane.d > 0.99);
        const col = st < 0 ? 12 : p.colors[st];
        for (let t = 1; t + 1 < f.verts.length; t++) {
          const [a, b, d] = [v[f.verts[0]], v[f.verts[t]], v[f.verts[t + 1]]];
          const area = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]);
          if (area > -1e-9) continue;
          const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]))), x1 = Math.min(c.W - 1, Math.floor(Math.max(a[0], b[0], d[0])));
          const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]))), y1 = Math.min(c.H - 1, Math.floor(Math.max(a[1], b[1], d[1])));
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const w1 = ((x - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (y - a[1])) / area, w2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
            if (w1 < -1e-6 || w2 < -1e-6 || w1 + w2 > 1 + 1e-6) continue;
            const z = a[2] + w1 * (b[2] - a[2]) + w2 * (d[2] - a[2]);
            if (z < depth[y * c.W + x]) { depth[y * c.W + x] = z; id[y * c.W + x] = col; }
          }
        }
      });
    });
    const L = 14; const joint = new Float64Array(14 * L); const pa = new Float64Array(14); const pb = new Float64Array(L); let n = 0;
    for (let i = 0; i < N; i++) { if (id[i] < 0 && !c.sure[i]) continue; const a = id[i] + 1; joint[a * L + c.label[i]]++; pa[a]++; pb[c.label[i]]++; n++; }
    let mi = 0;
    for (let a = 0; a < 14; a++) for (let b = 0; b < L; b++) if (joint[a * L + b]) mi += (joint[a * L + b] / n) * Math.log((joint[a * L + b] * n) / (pa[a] * pb[b]));
    return mi;
  };
  interface Node { s: PentagramState; names: string[]; last: number; score: number }
  let level: Node[] = [{ s: PentagramState.solved(model), names: [], last: -1, score: 0 }];
  console.log('solved', score(level[0].s).toFixed(4));
  const keep = [150, 200, 120, 80, 60];
  for (let d = 0; d < keep.length; d++) {
    const next: Node[] = []; const seen = new Set<string>();
    for (const n of level) for (const k of n.s.freeAxes()) {
      if (k === n.last) continue;
      for (const { turn } of n.s.stops(k, 1)) {
        const s = n.s.clone(); const name = formatMove(nameTurn(n.s, turn)); s.apply(turn, false);
        const key = PIECES.map((_, i) => (s as unknown as { worldIds: Int32Array }).worldIds[i]).join();
        if (seen.has(key)) continue; seen.add(key);
        next.push({ s, names: [...n.names, name], last: k, score: score(s) });
      }
    }
    next.sort((a, b) => b.score - a.score);
    level = next.slice(0, keep[d]);
    console.log(`depth ${d + 1}: ${next.length} states; ` + next.slice(0, 5).map((n) => `${n.score.toFixed(4)} ${n.names.join(' ')}`).join(' | '));
  }
}, 900000);
