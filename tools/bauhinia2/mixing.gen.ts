/** How well the scramble mixes: npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts mixing */
import { it } from 'vitest';
import { ChunkMeter, chunkSizes } from '../../src/puzzle/jumble';
import { DODECA_ROTATIONS } from '../../src/bauhinia2/geometry';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { JUMBLE_SIDE, calmestSide, mixing, randomThirds, scramble, seededRng } from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState } from '../../src/bauhinia2/state';

const SEEDS = 12;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

it('120° turns', () => {
  const model = new BauhiniaModel();
  for (const n of [20, 30, 45, 60, 75, 90, 120, 200]) {
    const runs = Array.from({ length: SEEDS }, (_, s) => {
      const st = BauhiniaState.solved(model);
      for (const { turn } of randomThirds(model, n, seededRng(s + 1))) st.apply(turn, false);
      const untouched = SHAPES.map((_, sh) => mean(PIECES.flatMap((p, i) => (p.shape === sh ? [Math.hypot(...st.center(i).map((v, k) => v - p.center[k])) < 1e-3 ? 1 : 0] : []))));
      return { ...mixing(st), untouched };
    });
    console.log(n, 'in place', pct(mean(runs.map((r) => r.placed))), 'own face', pct(mean(runs.map((r) => r.home))), 'neighbours together', pct(mean(runs.map((r) => r.joined))), SHAPES.map((s, k) => `${s.name} ${pct(mean(runs.map((r) => r.untouched[k])))}`).join(' '));
  }
});

it('whole scramble', () => {
  const model = new BauhiniaModel();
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
    const st = BauhiniaState.solved(model);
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
  console.log('before the walk: in place', pct(mean(mid.map((r) => r.placed))), 'own face', pct(mean(mid.map((r) => r.home))), 'neighbours together', pct(mean(mid.map((r) => r.joined))), 'different ends', ends.size, 'of', rows.length);
  const range = (a: number[], f = pct) => `${f(Math.min(...a))} to ${f(Math.max(...a))}, mean ${f(mean(a))}`;
  console.log('largest chunk', range(chunk), '| calmest side', range(calm), '| turns', range(length, (x) => x.toFixed(0)), '| ms', range(slow, (x) => x.toFixed(0)), '| short of the goal', calm.filter((x) => x < JUMBLE_SIDE).length);
  if (process.env.TEXT) console.log(scramble(model, seededRng(1)).text);
}, 100000);
