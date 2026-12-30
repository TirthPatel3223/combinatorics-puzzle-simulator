/** How well scrambles mix, in one line a puzzle: IDS=a,b N=12 npx vite-node tools/assorted/mixlook.gen.ts */
import { env } from 'node:process';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { homeShare, kindsOf, pairShares, scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';

const mean = (a: readonly number[]) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
for (const id of env.IDS!.split(',') as AssortedId[]) {
  const model = new Model(specOf(id));
  const N = Number(env.N ?? 12);
  const t0 = Date.now();
  const used = new Map<string, number>();
  const [homes, lengths, pairs, shapes]: number[][] = [[], [], [], []];
  const moved = model.pieces.map(() => 0);
  for (let seed = 1; seed <= N; seed++) {
    const s = scramble(model, seededRng(seed));
    const st = State.solved(model);
    for (const t of s.turns) {
      if (!st.apply(t)) throw new Error(`${id}: ${t.name} is blocked`);
      const { name } = model.spec.grips[t.grip];
      used.set(name, (used.get(name) ?? 0) + 1);
    }
    homes.push(homeShare(st));
    lengths.push(s.turns.length);
    pairs.push(...pairShares(st).map((p) => p.share));
    shapes.push(st.inShape() ? 1 : 0);
    model.pieces.forEach((_, i) => (moved[i] += st.orientation(i) ? 1 : 0));
    if (seed === 1) console.log(s.turns.map((t) => t.name).join(' '));
  }
  console.log(id, 'kinds', new Set(kindsOf(model)).size, 'length', Math.min(...lengths), mean(lengths), Math.max(...lengths), 'home', mean(homes), Math.max(...homes).toFixed(2), 'together', mean(pairs), 'in shape', mean(shapes), 'least moved piece', Math.min(...moved), 'of', N, 'ms', Math.round((Date.now() - t0) / N), [...used].map(([a, b]) => `${a}:${b}`).join(' '));
}
