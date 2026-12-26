/** How well the scramble mixes: npx vitest run --disable-console-intercept -c tools/cloveroctahedron/vitest.config.ts mixing */
import { it } from 'vitest';
import { OCTA_ROTATIONS } from '../../src/cloveroctahedron/geometry';
import { PIECES, type PieceKind, SHAPES } from '../../src/cloveroctahedron/pieces';
import { calmestSide, joinedShares, placedShare, readScramble, scramble, seededRng } from '../../src/cloveroctahedron/scramble';
import { CloverOctModel, CloverOctState } from '../../src/cloveroctahedron/state';
import { ChunkMeter, intactness, largestChunk } from '../../src/puzzle/jumble';

const N = Number(process.env.N ?? 60);
const KINDS = SHAPES.map((s) => s.name);
const pct = (x: number) => `${(100 * x).toFixed(0)}%`;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const range = (a: number[], f = pct) => `${f(Math.min(...a))} to ${f(Math.max(...a))}, mean ${f(mean(a))}`;

it('mixing', () => {
  const model = new CloverOctModel();
  const meter = new ChunkMeter(OCTA_ROTATIONS);
  const home = (s: CloverOctState) => KINDS.map((k: PieceKind) => placedShare(s, [k]));
  /** Per point in the scramble: shares at home by kind, and pairs together by kind. */
  const rows = new Map<string, { home: number[][]; joined: Record<string, number>[] }>();
  const note = (at: string, s: CloverOctState) => {
    const r = rows.get(at) ?? { home: [], joined: [] };
    r.home.push(home(s));
    r.joined.push(joinedShares(s));
    rows.set(at, r);
  };
  const all: Record<string, number[]> = { swaps: [], walk: [], ms: [], intact: [], chunk: [], calm: [], free: [], jumbling: [], read: [], moves: [] };
  const ends = new Set<string>();
  for (let seed = 0; seed < N; seed++) {
    const t0 = performance.now();
    const r = scramble(model, seededRng(1000 + seed));
    all.ms.push(performance.now() - t0);
    const s = CloverOctState.solved(model);
    r.turns.forEach((t, n) => {
      if (!s.apply(t)) throw new Error('blocked');
      if (n + 1 <= r.mixed && (n + 1) % 24 === 0) note(`after ${(n + 1) / 6} swaps`.padEnd(16), s);
      if (n + 1 === r.mixed) note('before the walk ', s);
    });
    note('end             ', s);
    const labels = PIECES.map((_, i) => meter.label(s.matrix(i)));
    ends.add(labels.join());
    all.swaps.push(r.mixed / 6);
    all.walk.push(r.turns.length - r.mixed);
    all.jumbling.push(r.turns.slice(r.mixed).filter((t) => Math.abs(Math.cos(t.angle) + 1) > 1e-6).length);
    all.intact.push(intactness(labels));
    all.chunk.push(largestChunk(labels));
    all.calm.push(calmestSide(s));
    all.free.push(s.freeAxes().length);
    all.moves.push(r.turns.length);
    const t1 = performance.now();
    readScramble(new CloverOctModel(), r.text);
    all.read.push(performance.now() - t1);
  }
  for (const [at, r] of [...rows].filter(([, r]) => r.home.length > N / 2)) {
    console.log(at, 'home:', KINDS.map((k, i) => `${k} ${pct(mean(r.home.map((x) => x[i])))}`).join(', '), '| together:', Object.keys(r.joined[0]).map((k) => `${k} ${pct(mean(r.joined.map((x) => x[k])))}`).join(', '));
  }
  for (const [k, v] of Object.entries(all)) console.log(k, /intact|chunk|calm/.test(k) ? range(v) : range(v, (x) => x.toFixed(0)));
  console.log('different ends', ends.size, 'of', N);
}, 110000);
