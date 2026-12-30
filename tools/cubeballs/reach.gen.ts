/** Which places the F1's plain turns and each of its algorithms carry every kind of piece to, as sets: npx vite-node tools/cubeballs/reach.gen.ts */
import { Model } from '../../src/assorted/model';
import { algorithmsOf, kindsOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { resolveMove } from '../../src/assorted/notation';
import { mat3Vec } from '../../src/puzzle/vec';

const model = new Model(specOf('verypuzzle-crazy-chopper-f1'));
const kinds = kindsOf(model);
const root = model.pieces.map((_, i) => i);
const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
const key = (v: readonly number[]) => v.map((x) => Math.round(x * 1000) || 0).join();
const at = new Map(model.pieces.map((p, i) => [key(p.center), i]));
const join = (st: State) => model.pieces.forEach((p, i) => { const to = at.get(key(mat3Vec(st.matrix(i), p.center))); if (to !== undefined) root[find(i)] = find(to); });
const show = (name: string) => console.log(name, [...new Set(kinds)].map((k) => { const n = new Map<number, number>(); kinds.forEach((x, i) => { if (x === k) n.set(find(i), (n.get(find(i)) ?? 0) + 1); }); return `${k}: ${[...n.values()].join('+')}`; }).join(' | '));
model.spec.grips.forEach((_, i) => { const st = State.solved(model); st.apply(st.step(i, 1), false); if (st.inShape()) join(st); });
show('plain turns');
const all = algorithmsOf(model);
const texts = model.spec.algorithms!;
const base = [...root];
texts.forEach((text, k) => {
  base.forEach((r, i) => (root[i] = r));
  const per = all.length / texts.length;
  for (const a of all.slice(k * per, (k + 1) * per)) { const st = State.solved(model); for (const m of a.moves) st.apply(resolveMove(st, m)!, false); join(st); }
  show(text);
});
