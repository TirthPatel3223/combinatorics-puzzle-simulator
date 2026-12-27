/**
 * npx vite-node tools/crazyminx/mix.gen.ts <id,...> [turns,... or 0 for the app's own scramble] [seeds]
 * How well random turns mix a crazy Megaminx: for the kind of neighbours that is worst off, the share still together (mean and
 * worst of the seeds). By chance alone it is about 0.02.
 */
import { measure } from '../../src/dodeca/mixing';
import { dodecaModel } from '../../src/dodeca/model';
import { generateScramble } from '../../src/dodeca/scramble';
import { DodecaState } from '../../src/dodeca/state';
const [ids, turns = '0', seeds = '12'] = process.argv.slice(2);
for (const id of ids.split(',')) {
  const m = dodecaModel(id as never);
  for (const n of turns.split(',')) {
    const sum = new Map<string, number>();
    let worst = 0;
    let all = 0;
    let ms = 0;
    for (let s = 1; s <= +seeds; s++) {
      const t = Date.now();
      const { turns: list } = generateScramble(m, 100 + s, +n ? { turns: +n, algorithms: 0, jumble: 0 } : undefined);
      ms += Date.now() - t;
      const at = DodecaState.solved(m);
      list.forEach((x) => at.apply(x));
      const q = measure(at);
      worst = Math.max(worst, q.worst.share);
      all += q.together / +seeds;
      for (const [k, [a, b]] of q.byKind) sum.set(k, (sum.get(k) ?? 0) + a / b / +seeds);
    }
    const [k, x] = [...sum].sort((a, b) => b[1] - a[1])[0];
    console.log(`${id.padEnd(30)} ${n.padStart(4)} turns: together ${all.toFixed(3)}, worst kind ${k} ${x.toFixed(2)} on average, ${worst.toFixed(2)} at worst (${(ms / +seeds).toFixed(0)} ms)`);
  }
}
