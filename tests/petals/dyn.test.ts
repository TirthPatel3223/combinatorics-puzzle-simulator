import { it } from 'vitest';
import { geraniums } from '../../src/rounds/puzzles/geranium';
import { Model, State } from '../../src/rounds/state';
import { parseSequence } from '../../src/assorted/notation';
const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const only = process.env.ONLY;
for (const [id, spec] of Object.entries(geraniums)) if (!only || only === id) it(id, () => {
  const model = new Model({ ...spec, id: id as never });
  const st0 = State.solved(model);
  const out = [id, 'free at start', [...st0.free()].map((g) => model.spec.grips[g].name).join('')];
  for (const g of st0.free()) out.push(model.spec.grips[g].name + ':' + st0.stops(g, true).join(','));
  console.log(out.join(' '));
  for (const seed of [1, 2, 3]) {
    const t0 = performance.now();
    const list = spec.scramble(seeded(seed * 7919), model);
    const ms = performance.now() - t0;
    const st = State.solved(model);
    const used = new Map<string, number>(); const sizes: number[] = [];
    for (const m of parseSequence(model, list.join(' '))) { if (!st.canTurn(m.grip)) throw Error('blocked'); st.apply(st.step(m.grip, -m.dir * m.steps)); const n = model.spec.grips[m.grip].name; used.set(n, (used.get(n) ?? 0) + 1); sizes.push(st.free().size); }
    const n = model.spec.parts.length;
    const home = model.spec.parts.filter((_, i) => st.poseId(i) === 0).length;
    console.log(id, seed, `${ms.toFixed(0)}ms home ${home}/${n} solved ${st.isSolved()} poses ${model.poses.size} mean free ${(sizes.reduce((a, b) => a + b) / sizes.length).toFixed(1)}`, [...used].sort().map(([a, b]) => a + b).join(' '));
  }
}, 60000);
