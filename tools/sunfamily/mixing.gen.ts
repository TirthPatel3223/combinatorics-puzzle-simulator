/**
 * How well the scramble mixes, over several seeds (docs of the three puzzles have the tables).
 *
 *   MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/mixing --disableConsoleIntercept
 *
 * SEEDS (default 10); LENGTHS, e.g. "30 60 90", to measure other lengths of the first part (algorithms of 2-4 turns).
 */
import { it } from 'vitest';
import { type Mixing, measure, touchingPairs } from '../../src/sunfamily/mixing';
import { scramble } from '../../src/sunfamily/scramble';
import type { ModelId } from '../../src/sunfamily/spec';
import { loadSpec } from '../../src/sunfamily/specs';
import { SunState, createModel } from '../../src/sunfamily/state';

it('measures mixing', async () => {
  const model = createModel(await loadSpec((process.env.MODEL ?? 'heavens-eyes') as ModelId));
  const seeds = Number(process.env.SEEDS ?? 10);
  const kinds: Record<string, number> = {};
  for (const p of touchingPairs(model)) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
  console.log('pairs that touch', JSON.stringify(kinds));
  const pct = (v: number) => `${(100 * v).toFixed(0)}%`;
  const lengths = process.env.LENGTHS ? process.env.LENGTHS.split(' ').map(Number) : [undefined];
  for (const length of lengths) {
    const all: Mixing[] = [];
    const turns: number[] = [];
    let ms = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const t = performance.now();
      const steps = scramble(model, seed, length === undefined ? {} : { algorithms: length });
      ms += performance.now() - t;
      const s = SunState.solved(model);
      for (const step of steps) s.carry(step.move, step.moving);
      all.push(measure(s));
      turns.push(steps.length);
    }
    const mean = (f: (m: Mixing) => number) => all.reduce((s, m) => s + f(m), 0) / seeds;
    const median = [...all.map((m) => m.largestBlock)].sort((a, b) => a - b)[seeds >> 1];
    console.log(`algorithms ${length ?? 'as shipped'}: ${Math.min(...turns)}-${Math.max(...turns)} turns, ${(ms / seeds).toFixed(0)} ms`);
    console.log(`   largest block: median ${pct(median)}, worst ${pct(Math.max(...all.map((m) => m.largestBlock)))}; calmest face: ${mean((m) => m.calmestFace).toFixed(1)} stickers gone (least ${Math.min(...all.map((m) => m.calmestFace))}); free faces ${mean((m) => m.freeFaces).toFixed(1)} (least ${Math.min(...all.map((m) => m.freeFaces))}); edges with all four kites ${mean((m) => m.wholeEdges).toFixed(1)}`);
    console.log(`   out of place: ${Object.keys(all[0].displaced).map((k) => `${k} ${pct(mean((m) => m.displaced[k]))}`).join(', ')}`);
    console.log(`   still together: ${Object.keys(kinds).map((k) => `${k} ${pct(mean((m) => m.together[k]))} (worst ${pct(Math.max(...all.map((m) => m.together[k])))})`).join(', ')}`);
  }
});
