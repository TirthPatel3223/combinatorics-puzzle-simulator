/**
 * How far a scramble mixes, against its length.  npx vitest run --config tools/tuttstarminx/vitest.config.ts mixing
 */
import { test } from 'vitest';
import { largestChunk } from '../../src/puzzle/jumble';
import { FACE_NORMALS } from '../../src/tuttstarminx/geometry';
import { COLOURED, PIECES, PIECE_KINDS, SHAPES } from '../../src/tuttstarminx/pieces';
import { distance, mat3Vec } from '../../src/puzzle/vec';
import { DEFAULT_SCRAMBLE, type ScrambleOptions, chunkLabels, generateScramble } from '../../src/tuttstarminx/scramble';
import { StarminxState } from '../../src/tuttstarminx/state';

/** Pairs of coloured pieces with a cut face in common (they touch when solved), by the kinds that meet. */
const cen = PIECES.map((p) => SHAPES[p.shape].poly.vertices.map((v) => mat3Vec(p.home, v)));
export const PAIRS = (() => {
  const out = new Map<string, [number, number][]>();
  for (const i of COLOURED)
    for (const j of COLOURED) {
      if (j <= i) continue;
      const shared = cen[i].filter((v) => cen[j].some((w) => distance(v, w) < 1e-6)).length;
      if (shared < 3) continue;
      const k = [PIECES[i].kind, PIECES[j].kind].join('-');
      if (!out.has(k)) out.set(k, []);
      out.get(k)!.push([i, j]);
    }
  return out;
})();

const median = (a: number[]) => a.slice().sort((x, y) => x - y)[a.length >> 1];
const pct = (x: number) => (100 * x).toFixed(0).padStart(4) + '%';

function measure(o: ScrambleOptions, n = 12) {
  const solved = StarminxState.solved();
  const off: number[] = [], chunk: number[] = [], calm: number[] = [], len: number[] = [], free: number[] = [], ms: number[] = [], disp: number[] = [];
  const pairs = new Map([...PAIRS.keys()].map((k) => [k, [] as number[]]));
  const kinds = new Map(PIECE_KINDS.slice(0, 4).map((k) => [k, [] as number[]]));
  for (let seed = 1; seed <= n; seed++) {
    const t = performance.now();
    const s = generateScramble(seed * 7919, o);
    ms.push(performance.now() - t);
    const st = StarminxState.solved();
    for (const m of s.turns) st.apply(m);
    len.push(s.turns.length);
    chunk.push(largestChunk(chunkLabels(st)));
    free.push(st.freeParts().length);
    disp.push(st.displaced().length / COLOURED.length);
    off.push(COLOURED.filter((i) => st.place[i] !== solved.place[i]).length / COLOURED.length);
    for (const [k, list] of kinds) { const ids = COLOURED.filter((i) => PIECES[i].kind === k); list.push(ids.filter((i) => st.place[i] !== solved.place[i]).length / ids.length); }
    // A pair is still together when both pieces were carried by the same rotation.
    for (const [k, list] of PAIRS) pairs.get(k)!.push(list.filter(([i, j]) => rel(st, i) === rel(st, j)).length / list.length);
    // Calmest face: share of a face's 6 or 11 stickers still showing the colour that is most common there.
    if (o.jumble === 0) {
      const count = FACE_NORMALS.map(() => new Map<number, number>());
      for (const i of COLOURED) st.facesOf(i).forEach((at, k) => count[at].set(PIECES[i].faces[k], (count[at].get(PIECES[i].faces[k]) ?? 0) + 1));
      calm.push(Math.max(...count.map((c, f) => Math.max(...c.values()) / (f < 12 ? 11 : 6))));
    }
  }
  console.log(`${JSON.stringify(o)} turns ${median(len)} ms ${median(ms).toFixed(0)}/${Math.max(...ms).toFixed(0)} away ${pct(median(off))} (worst ${pct(Math.min(...off))}) displaced ${pct(median(disp))} chunk ${pct(median(chunk))} (max ${pct(Math.max(...chunk))}) free ${median(free)} (min ${Math.min(...free)})${calm.length ? ` calmest face ${pct(median(calm))}` : ''}`);
  console.log('   away by kind', [...kinds].map(([k, l]) => `${k} ${pct(median(l))}`).join(' '), '| neighbours together', [...pairs].map(([k, l]) => `${k} ${pct(median(l))}`).join(' '));
}
import { mat3Mul, mat3Transpose } from '../../src/puzzle/vec';
const rel = (s: StarminxState, i: number) => mat3Mul(s.matrix(i), mat3Transpose(PIECES[i].home)).slice(0, 6).map((x) => Math.round(x * 1e4) + 0).join();

test('mixing', () => {
  console.log([...PAIRS].map(([k, l]) => `${k} ${l.length}`).join(', '));
  for (const thirds of process.env.QUICK ? [] : [10, 20, 30, 40, 60, 80, 120]) measure({ thirds, between: 0, jumble: 0 });
  for (const jumble of [0, 40]) measure({ ...DEFAULT_SCRAMBLE, jumble });
}, 1800000);
