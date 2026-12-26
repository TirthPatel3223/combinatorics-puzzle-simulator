/**
 * Finds the state shown in kewbz-8.jpg: every reachable state in every orientation, half way through R2,
 * against the colours read off the photo.   npx vitest run -c tools/gearmegaminx/vitest.config.ts decode
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUBE_GROUP, rotAxisAngle } from '../../src/gear3/geometry';
import { Gear3State } from '../../src/gear3/state';
import { DODECA_FACES } from '../../src/gearmegaminx/config';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { buildGearMegaminxGeometry } from '../../src/gearmegaminx/render/pieces';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec, normalize } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const PHI = (1 + Math.sqrt(5)) / 2;
const NAMES: Record<string, Vec3> = {
  white: [1, 0, PHI], yellow: [-1, 0, PHI], blue: [0, PHI, 1], lilac: [0, PHI, -1], green: [PHI, -1, 0],
  orange: [1, 0, -PHI], grey: [-1, 0, -PHI], lime: [-PHI, 1, 0], pink: [-PHI, -1, 0],
};
const SEEN: [string, number, number][] = [
  ['grey', 370, 230], ['grey', 425, 310], ['grey', 455, 385],
  ['orange', 477, 447], ['orange', 490, 500], ['orange', 505, 580], ['orange', 400, 80],
  ['green', 490, 115], ['green', 575, 230], ['green', 490, 240], ['green', 600, 350],
  ['white', 605, 455], ['white', 605, 548], ['white', 190, 165],
  ['lime', 320, 475], ['lime', 285, 555], ['lime', 400, 560], ['lime', 350, 640], ['lime', 255, 110], ['lime', 218, 105], ['lime', 270, 140],
  ['yellow', 262, 243], ['yellow', 300, 365],
  ['blue', 120, 255], ['blue', 180, 285], ['blue', 215, 420], ['blue', 85, 370], ['blue', 165, 505], ['blue', 115, 445],
];

it('decodes kewbz-8', async () => {
  const cam = JSON.parse(readFileSync('fit-out/gearmegaminx/k8-cam.json', 'utf8')) as { R: Mat3; t: Vec3; f: number; pp: [number, number]; extra: [number, number] };
  const geo = buildGearMegaminxGeometry(await loadManifoldKernel(), MODEL);
  const colour = (n: Vec3) => DODECA_FACES.find((f) => dot(normalize(f.normal as Vec3), normalize(n)) > 0.999)!.color;
  const seen = SEEN.map(([c, x, y]) => ({ c: colour(NAMES[c]), x, y }));
  const mean = (p: Float32Array): Vec3 => {
    const s: Vec3 = [0, 0, 0];
    for (let i = 0; i < p.length; i++) s[i % 3] += p[i] / (p.length / 3);
    return s;
  };
  const RX = [rotAxisAngle([1, 0, 0], -Math.PI / 4 + cam.extra[0]), rotAxisAngle([1, 0, 0], -Math.PI / 2 + cam.extra[1])];
  // mask[piece][ori]: which of the readings the piece explains
  const mask = MODEL.pieces.map((pc) =>
    CUBE_GROUP.elements.map((m, o) => {
      const st = Gear3State.solved(MODEL);
      st.ori[pc.id] = o;
      const x = Math.round(st.piecePos(pc.id)[0]);
      const w = x === 0 ? mat3Mul(RX[0], m) : x === 1 ? mat3Mul(RX[1], m) : m;
      let bits = 0;
      const all = [...geo.parts[pc.id].stickers, ...(pc.edgeIndex >= 0 ? geo.cogs[pc.edgeIndex]!.stickers : [])];
      for (const s of all) {
        const q = mat3Vec(w, mean(s.positions));
        const c = mat3Vec(cam.R, q).map((v, i) => v + cam.t[i]);
        if (c[2] > cam.t[2] + 0.2) continue;
        const px = (cam.f * c[0]) / c[2] + cam.pp[0];
        const py = (cam.f * c[1]) / c[2] + cam.pp[1];
        seen.forEach((r, i) => {
          if (r.c === s.color && Math.hypot(px - r.x, py - r.y) < 32) bits |= 1 << i;
        });
      }
      return bits;
    }),
  );
  const start = Gear3State.solved(MODEL);
  const queue: { ori: Uint8Array; path: string }[] = [{ ori: start.ori, path: '' }];
  const known = new Set<string>([start.ori.join()]);
  const best: { n: number; miss: number; g: number; path: string }[] = [];
  const pop = (b: number) => { let n = 0; for (let v = b; v; v &= v - 1) n++; return n; };
  const hist: number[] = Array(seen.length + 1).fill(0);
  for (let h = 0; h < queue.length; h++) {
    const { ori, path } = queue[h];
    for (let g = 0; g < 24; g++) {
      let bits = 0;
      for (let i = 0; i < 26; i++) bits |= mask[i][CUBE_GROUP.mul(g, ori[i])];
      const n = pop(bits);
      hist[n]++;
      if (!best.length || n >= best[0].n) {
        if (best.length && n > best[0].n) best.length = 0;
        if (best.length < 20) best.push({ n, miss: ((1 << seen.length) - 1) & ~bits, g, path });
      }
    }
    for (const face of ['U', 'R', 'F'] as const) {
      for (const amount of [2, -2]) {
        const s = start.clone();
        s.ori.set(ori);
        s.apply({ face, amount });
        const k = s.ori.join();
        if (known.has(k)) continue;
        known.add(k);
        queue.push({ ori: s.ori.slice(), path: `${path} ${face}2${amount < 0 ? "'" : ''}`.trim() });
      }
    }
  }
  const lines: string[] = [];
  lines.push(['states', queue.length, 'histogram', hist.join(' ')].join(' '));
  for (const b of best) lines.push([b.n, 'of', seen.length, 'g', b.g, b.path, '| missing:', SEEN.filter((_, i) => b.miss & (1 << i)).join(' ; ')].join(' '));
  writeFileSync('fit-out/gearmegaminx/k8-state.txt', lines.join('\n'));
});
