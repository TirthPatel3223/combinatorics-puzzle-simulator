/** How well the scramble mixes: npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts mixing */
import { it } from 'vitest';
import { ChunkMeter, chunkSizes } from '../../src/puzzle/jumble';
import { DODECA_ROTATIONS } from '../../src/bauhinia2/geometry';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { mixing, randomThirds, scramble, seededRng } from '../../src/bauhinia2/scramble';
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
    console.log(n, 'in place', pct(mean(runs.map((r) => r.placed))), 'own face', pct(mean(runs.map((r) => r.home))), SHAPES.map((s, k) => `${s.name} ${pct(mean(runs.map((r) => r.untouched[k])))}`).join(' '));
  }
});

it('whole scramble', () => {
  const model = new BauhiniaModel();
  const meter = new ChunkMeter(DODECA_ROTATIONS);
  const rows = Array.from({ length: SEEDS }, (_, s) => {
    const t0 = performance.now();
    const r = scramble(model, seededRng(100 + s));
    const ms = performance.now() - t0;
    const st = BauhiniaState.solved(model);
    for (const t of r.turns) if (!st.apply(t)) throw new Error('blocked');
    const c = chunkSizes(PIECES.map((_, i) => meter.label(st.matrix(i))));
    return `${r.mixed}+${r.turns.length - r.mixed} chunk ${pct(c[0] / PIECES.length)} of ${c.length} out ${st.outOfShapeCount()} free ${st.freeAxes().length} ${ms.toFixed(0)} ms`;
  });
  console.log(rows.join('\n'));
  console.log(scramble(model, seededRng(1)).text);
});
