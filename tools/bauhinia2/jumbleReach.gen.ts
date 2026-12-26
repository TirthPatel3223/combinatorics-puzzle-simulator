/**
 * Does jumbling reach dodecahedron positions that 120° turns do not? Those turns are even permutations of every
 * kind of piece and keep the number of flipped edges even. Random jumbles steered back into shape look for an exception.
 *   SEED=1 npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts jumbleReach
 */
import { it } from 'vitest';
import { FACE_NORMAL } from '../../src/bauhinia2/geometry';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { seededRng } from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState } from '../../src/bauhinia2/state';
import { type Vec3, add, mat3Vec, scale } from '../../src/puzzle/vec';

it('reach', () => {
  const model = new BauhiniaModel();
  const seed = Number(process.env.SEED ?? 1);
  const rng = seededRng(seed);
  const t0 = performance.now();
  const spots = PIECES.flatMap((p, i) => p.colors.map((f) => ({ i, sh: p.shape, at: add(scale(FACE_NORMAL[f], 2), p.center) })));
  const key = (v: Vec3) => v.map((x) => Math.round(x * 1e3) + 0).join();
  const index = new Map(spots.map((s, k) => [key(s.at), k]));
  const odd = (perm: Map<number, number>) => { const seen = new Set<number>(); let o = 0; for (const a of perm.keys()) { let l = 0; for (let j = a; !seen.has(j); j = perm.get(j)!) { seen.add(j); l++; } if (l && l % 2 === 0) o ^= 1; } return o; };
  let returns = 0; let deep = 0; const lens: number[] = []; const kinds = new Map<string, number>();
  while (performance.now() - t0 < 40000) {
    let s = BauhiniaState.solved(model); let since = 0; const depth = 3 + Math.floor(rng() * 8); let axes = new Set<number>();
    for (let n = 0; n < 80; n++) {
      const free = s.freeAxes(); let best: BauhiniaState | null = null; let bv = Infinity; let ba = 0;
      for (let c = 0; c < (n < depth ? 1 : 7); c++) {
        const k = free[Math.floor(rng() * free.length)]; const st = s.stops(k, 1); if (!st.length) continue;
        const x = s.clone(); x.apply(st[Math.floor(rng() * st.length)].turn, false);
        const v = x.outOfShapeCount() + 12 * rng(); if (v < bv) { bv = v; best = x; ba = k; }
      }
      if (!best) break;
      s = best; since++; axes.add(ba);
      if (!s.isDodecahedron()) continue;
      if (since > 2) {
        returns++; if (axes.size >= 3) deep++; lens.push(since);
        const to = new Map<number, number>(); let bad = false;
        spots.forEach((q, k) => { const t = index.get(key(mat3Vec(s.deltaMatrix(q.i), q.at))); if (t === undefined) bad = true; else to.set(k, t); });
        if (bad) { kinds.set('OFF GRID', (kinds.get('OFF GRID') ?? 0) + 1); break; }
        const pieces = SHAPES.map((_, sh) => odd(new Map(PIECES.flatMap((p, i) => (p.shape === sh ? [[i, spots[to.get(spots.findIndex((q) => q.i === i))!].i] as const] : [])))));
        const flips = odd(new Map([...to].filter(([a]) => SHAPES[spots[a].sh].name === 'edge')));
        const k = `odd ${pieces.join('')} flips ${flips}`;
        kinds.set(k, (kinds.get(k) ?? 0) + 1);
      }
      since = 0; axes = new Set(); if (n >= depth) break;
    }
  }
  console.log('seed', seed, 'returns to shape', returns, 'with 3+ corners', deep, 'longest', Math.max(...lens), [...kinds].map((k) => k.join(': ')).join(' | '));
}, 100000);
