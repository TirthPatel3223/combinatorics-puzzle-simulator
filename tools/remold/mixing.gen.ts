/**
 * npx vite-node tools/remold/mixing.gen.ts [id,id…] [scrambles]  How well the scrambles mix. For pieces that touch in the solved shape: how many still
 * sit together the same way after a scramble, and after one with ten times as many turns. The same share means nothing more is to be gained.
 */
import { REMOLD_IDS, type RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { mulberry32, scramble } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State } from '../../src/remold/state';

const RUNS = Number(process.argv[3] ?? 400);
for (const id of (process.argv[2]?.split(',') ?? REMOLD_IDS) as RemoldId[]) {
  const spec = specOf(id);
  const model = new Model(spec);
  const start = State.solved(model);
  const far = (a: number, b: number) => Math.hypot(...[0, 1, 2].map((k) => model.pieces[a].center[k] - model.pieces[b].center[k]));
  // Every piece with its three nearest.
  const pairs = model.pieces.flatMap((_, i) => [...model.pieces.keys()].filter((j) => j !== i).sort((a, b) => far(i, a) - far(i, b)).slice(0, 3).map((j) => [i, j] as const));
  const share = (turns: number, runs: number) => {
    const long = Object.create(model, { spec: { value: { ...spec, scramble: turns } } }) as Model;
    const per = Array.from({ length: runs }, (_, seed) => {
      const s = start.clone();
      for (const t of scramble(long, mulberry32(seed + 1))) s.apply(t);
      const at = s.key().split(',');
      return pairs.filter(([a, b]) => at[a] === at[b]).length / pairs.length;
    });
    const mean = per.reduce((a, b) => a + b, 0) / runs;
    return { mean, max: Math.max(...per), se: Math.sqrt(per.reduce((a, b) => a + (b - mean) ** 2, 0)) / runs };
  };
  const [half, now, long] = [share(Math.ceil(spec.scramble / 2), RUNS), share(spec.scramble, RUNS), share(10 * spec.scramble, RUNS)];
  const pc = (x: number) => (100 * x).toFixed(1);
  console.log(id.padEnd(27), `turns ${spec.scramble}`.padEnd(10), `together: half ${pc(half.mean)}  scramble ${pc(now.mean)} ±${pc(now.se)}  ten times ${pc(long.mean)} ±${pc(long.se)}  worst ${pc(now.max)}`);
}
