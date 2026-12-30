/** npx vite-node tools/twisted/mix332.gen.ts [seeds]   How well the scrambles of the two Crazy 3×3×2s mix: neighbours still together, pieces that never move, the two circles. */
import { modelOf } from '../../src/assorted/model';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { length, sub } from '../../src/puzzle/vec';

const seeds = Number(process.argv[2] ?? 60);
for (const id of ['lee-mirror-crazy-3x3x2', 'lee-ghost-crazy-3x3x2'] as const) {
  const model = modelOf(specOf(id));
  const { pieces } = model;
  const reach = pieces.map((p, i) => Math.min(...pieces.map((q, j) => (i === j ? 9 : length(sub(p.center, q.center))))));
  const near = pieces.flatMap((p, i) => pieces.flatMap((q, j): [number, number][] => (i < j && length(sub(p.center, q.center)) < 1.35 * Math.max(reach[i], reach[j]) ? [[i, j]] : [])));
  const still = near.map(() => 0);
  const ways = pieces.map(() => new Set<number>());
  const used = new Map<string, number>();
  let turns = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const s = State.solved(model);
    const { turns: list } = scramble(model, seededRng(seed));
    for (const t of list) {
      if (!s.canTurn(t.grip)) throw new Error(`${id}: ${t.name} is blocked`);
      s.apply(t);
      const g = model.spec.grips[t.grip].name;
      used.set(g, (used.get(g) ?? 0) + 1);
    }
    if (s.isSolved()) throw new Error(`${id}: solved again`);
    turns += list.length;
    near.forEach(([a, b], k) => (still[k] += Number(s.orientation(a) === s.orientation(b))));
    pieces.forEach((_, i) => ways[i].add(s.orientation(i)));
  }
  const share = still.map((n) => n / seeds);
  const worst = share.map((x, k) => [x, k] as const).sort((a, b) => b[0] - a[0]).slice(0, 6);
  console.log(id, near.length, 'pairs, together', `${((100 * share.reduce((a, b) => a + b)) / share.length).toFixed(1)}%`, 'turns', (turns / seeds).toFixed(0), 'ways per piece', `${Math.min(...ways.map((w) => w.size))} to ${Math.max(...ways.map((w) => w.size))}`);
  console.log('  worst', worst.map(([x, k]) => `${(100 * x).toFixed(0)}% ${near[k].join('+')} ${near[k].map((i) => pieces[i].center.map((c) => c.toFixed(2)).join(',')).join(' | ')}`).join('; '));
  console.log('  turned', [...used].map(([g, n]) => `${g} ${(n / seeds).toFixed(1)}`).join(', '));
}
