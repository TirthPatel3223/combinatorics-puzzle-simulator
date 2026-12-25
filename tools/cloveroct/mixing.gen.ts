/** How well the scramble mixes: npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts mixing */
import { it } from 'vitest';
import { ChunkMeter, chunkSizes } from '../../src/puzzle/jumble';
import { OCTA_ROTATIONS } from '../../src/cloveroct/geometry';
import { PIECES, SHAPES } from '../../src/cloveroct/pieces';
import { JUMBLE_HORNS, JUMBLE_SIDE, calmestSide, joinedShares, placedShare, turnedHorns, mixing, scramble, seededRng } from '../../src/cloveroct/scramble';
import { CloverOctModel, CloverOctState } from '../../src/cloveroct/state';

const SEEDS = 12;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

it('whole scramble', () => {
  const model = new CloverOctModel();
  const meter = new ChunkMeter(OCTA_ROTATIONS);
  const from = Number(process.env.SEED ?? 100);
  const ends = new Set<string>();
  const mid: ReturnType<typeof mixing>[] = [];
  const calm: number[] = [];
  const midJoin: Record<string, number>[] = [];
  const endJoin: Record<string, number>[] = [];
  const horns: number[] = [];
  const chunk: number[] = [];
  const length: number[] = [];
  const slow: number[] = [];
  const stay = SHAPES.map(() => 0);
  const midStay = SHAPES.map(() => 0);
  const rows = Array.from({ length: Number(process.env.N ?? SEEDS) }, (_, s) => {
    const t0 = performance.now();
    const r = scramble(model, seededRng(from + s));
    const ms = performance.now() - t0;
    const st = CloverOctState.solved(model);
    r.turns.forEach((t, k) => {
      if (k === r.mixed) {
        if (!st.isOctahedron()) throw new Error('not in shape before the walk');
        mid.push(mixing(st));
        midJoin.push(joinedShares(st));
        PIECES.forEach((p, i) => (midStay[p.shape] += Math.hypot(...st.center(i).map((v, j) => v - p.center[j])) < 1e-3 ? 1 : 0));
      }
      if (!st.apply(t)) throw new Error('blocked');
    });
    const c = chunkSizes(PIECES.map((_, i) => meter.label(st.matrix(i))));
    ends.add(c.join());
    calm.push(calmestSide(st));
    endJoin.push(joinedShares(st));
    horns.push(turnedHorns(st));
    chunk.push(c[0] / PIECES.length);
    length.push(r.turns.length);
    slow.push(ms);
    const jumbles = r.turns.slice(r.mixed).filter((t) => Math.abs(Math.cos(t.angle) + 1) > 1e-6).length;
    PIECES.forEach((p, i) => (stay[p.shape] += Math.hypot(...st.center(i).map((v, k) => v - p.center[k])) < 1e-3 ? 1 : 0));
    return `${r.mixed}+${r.turns.length - r.mixed} (${jumbles} jumbling) chunk ${pct(c[0] / PIECES.length)} of ${c.length} [${c.join()}] out ${st.outOfShapeCount()} horns ${turnedHorns(st)} placed ${pct(placedShare(st))} calmest side ${pct(calm[s])} before: ${Object.values(mid[s]).map(pct).join(' ')} free ${st.freeAxes().length} ${ms.toFixed(0)} ms`;
  });
  console.log(rows.join('\n'));
  console.log('before the walk: in place', pct(mean(mid.map((r) => r.placed))), 'own face', pct(mean(mid.map((r) => r.home))), 'different ends', ends.size, 'of', rows.length);
  const range = (a: number[], f = pct) => `${f(Math.min(...a))} to ${f(Math.max(...a))}, mean ${f(mean(a))}`;
  for (const [when, all] of [['before the walk', midJoin], ['at the end', endJoin]] as const) console.log(`pairs together ${when}:`, Object.keys(all[0]).map((k) => `${k} ${pct(mean(all.map((x) => x[k])))}`).join(', '));
  console.log('largest chunk', range(chunk), '| calmest side', range(calm), '| turns', range(length, (x) => x.toFixed(0)), '| ms', range(slow, (x) => x.toFixed(0)), '| short of the goal', calm.filter((x, i) => x < JUMBLE_SIDE || horns[i] < JUMBLE_HORNS).length);
  console.log('in their own place before the walk:', SHAPES.map((x, k) => `${x.name} ${pct(midStay[k] / rows.length / PIECES.filter((p) => p.shape === k).length)}`).join(', '));
  console.log('still in their own place at the end:', SHAPES.map((x, k) => `${x.name} ${pct(stay[k] / rows.length / PIECES.filter((p) => p.shape === k).length)}`).join(', '));
  if (process.env.TEXT) console.log(scramble(model, seededRng(1)).text);
}, 100000);
