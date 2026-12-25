import { it } from 'vitest';
import { Model } from '../../src/icosa/model';
import { specOf } from '../../src/icosa/specs';
import { State } from '../../src/icosa/state';
import { calmestSide, intact, scramble, seededRng } from '../../src/icosa/scramble';
it('calm', { timeout: 100000 }, () => {
  const base = specOf('aj-clover-icosahedron-12-color');
  for (const [minFree, jumble, jumbleMin] of [[3, 80, 30], [2, 80, 30], [1, 80, 30], [2, 140, 60], [4, 80, 30]]) {
    const m = new Model({ ...base, scramble: { mix: 40, jumble, jumbleMin, minFree } });
    const t = performance.now();
    const r = Array.from({ length: 5 }, (_, k) => { const s = scramble(m, seededRng(k)); const st = State.solved(m); s.turns.forEach((x) => st.apply(x)); return `${calmestSide(st).toFixed(2)}/${intact(st).toFixed(2)}/${st.outCount()}/${st.free().length}/${s.turns.length}`; });
    console.log(minFree, jumble, jumbleMin, r.join('  '), ((performance.now() - t) / 5).toFixed(0), 'ms');
  }
});
