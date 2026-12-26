/** For stops of random states: which other layers are clear there, and were they clear just beside the stop too? */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { rotationByAngle } from '../../src/curvy/orient';
import { dot } from '../../src/puzzle/vec';
import { Model } from '../../src/cubemods/model';
import { seededRng } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it('stops', () => {
  const out: string[] = [];
  for (const id of ['jumble-prism-1', 'rhomdo-plus'] as const) {
    const model = new Model(specOf(id)), rng = seededRng(3), t0 = performance.now();
    const clear = (st: State, g: number, a: number) => {
      const r = model.table.intern(rotationByAngle(model.spec.grips[g].axis, a)), after = st.members(g).map((i) => model.sidesAt(i, model.mul(r, st.orientation(i))));
      return new Set(model.gripInfo[g].others.filter((h) => after.every((x) => x[h])));
    };
    const tally: Record<string, number> = {}, eg: Record<string, string> = {};
    const look = (st: State, g: number) => {
      for (const { turn } of st.stops(g, 1)) {
        const [at, lo, hi] = [0, -0.004, 0.004].map((e) => clear(st, g, turn.angle + e));
        const fresh = [...at].filter((h) => !(lo.has(h) && hi.has(h))), always = [...at].filter((h) => lo.has(h) && hi.has(h));
        const par = always.filter((h) => Math.abs(dot(model.spec.grips[h].axis, model.spec.grips[g].axis)) > 0.9999);
        const k = `fresh ${fresh.length ? 'yes' : 'NO'} always ${always.length ? (par.length === always.length ? 'parallel only' : 'others too') : 'none'}`;
        tally[k] = (tally[k] ?? 0) + 1;
        eg[k] ??= `${model.spec.grips[g].name} at ${((turn.angle * 180) / Math.PI).toFixed(2)} always ${always.map((h) => model.spec.grips[h].name)}`;
      }
    };
    for (const g of model.spec.grips.keys()) out.push(`${id} solved ${model.spec.grips[g].name}: ${State.solved(model).stops(g, 1).map(({ turn }) => { const a = clear(State.solved(model), g, turn.angle), b = clear(State.solved(model), g, turn.angle + 0.004); return `${((turn.angle * 180) / Math.PI).toFixed(2)}[${[...a].filter((h) => !b.has(h)).map((h) => model.spec.grips[h].name)}]`; }).join(' ')}`);
    while (performance.now() - t0 < 12000) {
      const st = State.solved(model);
      for (let k = 0; k < 25; k++) {
        const free = st.free(), g = free[Math.floor(rng() * free.length)], s = st.stops(g, 1);
        look(st, g);
        if (s.length) st.apply(s[Math.floor(rng() * s.length)].turn);
      }
    }
    for (const k in tally) out.push(`${id} ${k}: ${tally[k]}, e.g. ${eg[k]}`);
  }
  writeFileSync('fit-out/cubemods/stops.txt', out.join('\n') + '\n');
}, 60000);
