/** How well the scramble mixes: npx vitest run --disable-console-intercept -c tools/pentagram/vitest.config.ts mixing */
import { it } from 'vitest';
import { ChunkMeter, chunkSizes } from '../../src/puzzle/jumble';
import { DODECA_ROTATIONS } from '../../src/pentagram/geometry';
import { PIECES, SHAPES } from '../../src/pentagram/pieces';
import { JUMBLE_SIDE, calmestSide, mixing, randomThirds, scramble, seededRng } from '../../src/pentagram/scramble';
import { PentagramModel, PentagramState } from '../../src/pentagram/state';

const SEEDS = 12;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const joined = (runs: ReturnType<typeof mixing>[]) => Object.keys(runs[0].joined).map((k) => `${k} ${pct(mean(runs.map((r) => r.joined[k])))}`).join(', ');

it('120° turns', () => {
  const model = new PentagramModel();
  for (const n of [20, 30, 45, 60, 75, 90, 120, 200]) {
    const runs = Array.from({ length: SEEDS }, (_, s) => {
      const st = PentagramState.solved(model);
      for (const { turn } of randomThirds(model, n, seededRng(s + 1))) st.apply(turn, false);
      const untouched = SHAPES.slice(0, 4).map((_, sh) => mean(PIECES.flatMap((p, i) => (p.shape === sh ? [Math.hypot(...st.center(i).map((v, k) => v - p.center[k])) < 1e-3 ? 1 : 0] : []))));
      return { ...mixing(st), untouched };
    });
    console.log(n, 'in place', pct(mean(runs.map((r) => r.placed))), 'own face', pct(mean(runs.map((r) => r.home))), 'neighbours together', joined(runs), SHAPES.slice(0, 4).map((s, k) => `${s.name} ${pct(mean(runs.map((r) => r.untouched[k])))}`).join(' '));
  }
});

it('whole scramble', () => {
  const model = new PentagramModel();
  const meter = new ChunkMeter(DODECA_ROTATIONS);
  const from = Number(process.env.SEED ?? 100);
  const ends = new Set<string>();
  const mid: ReturnType<typeof mixing>[] = [];
  const calm: number[] = [];
  const chunk: number[] = [];
  const length: number[] = [];
  const slow: number[] = [];
  const rows = Array.from({ length: Number(process.env.N ?? SEEDS) }, (_, s) => {
    const t0 = performance.now();
    const r = scramble(model, seededRng(from + s));
    const ms = performance.now() - t0;
    const st = PentagramState.solved(model);
    r.turns.forEach((t, k) => {
      if (k === r.mixed) {
        if (!st.isDodecahedron()) throw new Error('not in shape before the walk');
        mid.push(mixing(st));
      }
      if (!st.apply(t)) throw new Error('blocked');
    });
    const c = chunkSizes(PIECES.map((_, i) => meter.label(st.matrix(i))));
    ends.add(c.join());
    calm.push(calmestSide(st));
    chunk.push(c[0] / PIECES.length);
    length.push(r.turns.length);
    slow.push(ms);
    const jumbles = r.turns.slice(r.mixed).filter((t) => Math.abs(Math.cos(t.angle) + 0.5) > 1e-6).length;
    return `${r.mixed}+${r.turns.length - r.mixed} (${jumbles} jumbling) chunk ${pct(c[0] / PIECES.length)} of ${c.length} [${c.join()}] out ${st.outOfShapeCount()} calmest side ${pct(calm[s])} free ${st.freeAxes().length} ${ms.toFixed(0)} ms`;
  });
  console.log(rows.join('\n'));
  console.log('before the walk: in place', pct(mean(mid.map((r) => r.placed))), 'own face', pct(mean(mid.map((r) => r.home))), 'neighbours together', joined(mid), 'different ends', ends.size, 'of', rows.length);
  const range = (a: number[], f = pct) => `${f(Math.min(...a))} to ${f(Math.max(...a))}, mean ${f(mean(a))}`;
  console.log('largest chunk', range(chunk), '| calmest side', range(calm), '| turns', range(length, (x) => x.toFixed(0)), '| ms', range(slow, (x) => x.toFixed(0)), '| short of the goal', calm.filter((x) => x < JUMBLE_SIDE).length);
  if (process.env.TEXT) console.log(scramble(model, seededRng(1)).text);
}, 100000);
