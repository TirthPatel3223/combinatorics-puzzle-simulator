/**
 * npx vite-node tools/gridmods/mixing.gen.ts [id,id…|-] [scrambles]  How well the scrambles mix. For pieces that touch in the solved shape: how
 * many still sit together the same way after a scramble (mean), the pair that does so most often (worst), and the mean
 * after scrambles four times as long. The same share means nothing more is to be gained.
 */
import { GRID_MODS, type GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';

const RUNS = Number(process.argv[3] ?? 200);
const pick = process.argv[2];
for (const id of (pick && pick !== '-' ? pick.split(',') : GRID_MODS.map((p) => p.id)) as GridModId[]) {
  const spec = specOf(id);
  const model = new Model(spec);
  const far = (a: number, b: number) => Math.hypot(...[0, 1, 2].map((k) => model.pieces[a].center[k] - model.pieces[b].center[k]));
  const pairs = model.pieces.flatMap((_, i) => [...model.pieces.keys()].filter((j) => j !== i).sort((a, b) => far(i, a) - far(i, b)).slice(0, 3).map((j) => [i, j] as const));
  const share = (factor: number, runs: number) => {
    const r = spec.recipe && { ...spec.recipe, rounds: factor * spec.recipe.rounds, runs: factor * spec.recipe.runs };
    const long = Object.create(model, { spec: { value: { ...spec, scramble: factor * spec.scramble, recipe: r } } }) as Model;
    const hits = pairs.map(() => 0);
    let turns = 0, ms = 0, least = Infinity, most = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const s = State.solved(model);
      const t0 = performance.now();
      const list = scramble(long, mulberry32(seed));
      ms += performance.now() - t0; turns += list.length; least = Math.min(least, list.length); most = Math.max(most, list.length);
      for (const t of list) s.apply(t);
      const at = s.key().split(',');
      pairs.forEach(([a, b], i) => { if (at[a] === at[b]) hits[i]++; });
    }
    const w = hits.indexOf(Math.max(...hits));
    return { mean: hits.reduce((a, b) => a + b, 0) / runs / pairs.length, worst: hits[w] / runs, pair: pairs[w], turns: turns / runs, ms: ms / runs, least, most };
  };
  const [now, long] = [share(1, RUNS), share(4, Math.ceil(RUNS / 2))];
  const pc = (x: number) => `${(100 * x).toFixed(1)}%`;
  console.log(id.padEnd(44), `mean ${pc(now.mean)} worst ${pc(now.worst)} (${now.pair}) turns ${now.turns.toFixed(0)} [${now.least}-${now.most}] ${now.ms.toFixed(1)} ms | 4x: mean ${pc(long.mean)} worst ${pc(long.worst)} [${long.least}-${long.most}]`);
}
