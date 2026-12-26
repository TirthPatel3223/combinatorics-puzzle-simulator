/** How well the app's scrambles mix, beside a walk of 3000 free turns. */
import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { mulberry32, scramble, togetherness } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State } from '../../src/bandaged/state';
import { shapeOf } from './shape';
const only = env.ONLY?.split(',');
const file = `fit-out/bandaged/mix-${env.PART ?? 0}.txt`;
mkdirSync('fit-out/bandaged', { recursive: true });
rmSync(file, { force: true });
it.each(BANDAGED.filter((p) => !only || only.includes(p.id)).map((p) => [p.id] as const))('%s', (id) => {
  const spec = specOf(id);
  const model = new Model(spec);
  const shape = shapeOf(model);
  const home = shape(State.solved(model)).list;
  /** In joined puzzles a body travels with its partners, so its pieces are told from its own core (or from the joint). */
  const mine = model.pieces.map((p) => p.body ?? p.parts?.[0]?.body ?? -1);
  const cores = (spec.bodies ?? []).map((b) => b.core);
  const told = (s: State): State => {
    if (!model.bodies.length) return s;
    const c = s.clone();
    c.at.forEach((m, i) => { c.at[i] = model.motions.mul(model.motions.inv(s.at[cores[mine[i]] ?? i]), m); });
    return c;
  };
  const vis = model.pieces.flatMap((p, i) => (p.hidden ? [] : [i]));
  const measure = (states: State[]) => {
    const places = vis.map(() => new Map<string, number>());
    let away = 0;
    const byPiece = vis.map(() => 0);
    for (const s of states) {
      const { list } = shape(told(s));
      vis.forEach((i, k) => {
        places[k].set(list[i], (places[k].get(list[i]) ?? 0) + 1);
        if (list[i] !== home[i]) { away++; byPiece[k]++; }
      });
    }
    const n = states.length;
    return { away: away / n / vis.length, rare: byPiece.filter((x) => x < n * 0.15).length, spread: vis.reduce((a, _, k) => a + places[k].size, 0) / vis.length, tog: states.reduce((a, s) => a + togetherness(s), 0) / n, solved: states.filter((s) => s.isSolved()).length };
  };
  const rng = mulberry32(5);
  const N = Number(env.N ?? 60);
  let ms = 0;
  let len = [999, 0, 0];
  const states: State[] = [];
  for (let i = 0; i < N; i++) {
    const t = performance.now();
    const turns = scramble(model, rng);
    ms = Math.max(ms, performance.now() - t);
    len = [Math.min(len[0], turns.length), len[1] + turns.length / N, Math.max(len[2], turns.length)];
    const s = State.solved(model);
    for (const t2 of turns) if (!s.apply(t2)) throw new Error('blocked');
    states.push(s);
  }
  // The reference: long walks, looked at every 300 turns after 1500.
  const refs: State[] = [];
  const until = performance.now() + 4000;
  while (refs.length < N && performance.now() < until) {
    const s = State.solved(model);
    let last = -1;
    for (let i = 1; i <= 3000 && refs.length < N; i++) {
      let f = [...s.free()].filter((g) => g !== last);
      if (!f.length) f = [...s.free()];
      const g = f[Math.floor(rng() * f.length)];
      const st = s.stops(g);
      s.apply({ grip: g, steps: st[Math.floor(rng() * st.length)] }, false);
      last = g;
      if (i >= 1500 && i % 100 === 0) refs.push(s.clone());
    }
  }
  const [a, b] = [measure(states), measure(refs.length ? refs : states)];
  const f = (m: typeof a) => `away ${m.away.toFixed(2)} rare ${m.rare} spread ${m.spread.toFixed(1)} together ${m.tog.toFixed(2)}`;
  appendFileSync(file, `${id.padEnd(34)} len ${len.map(Math.round).join('/')} ms ${Math.round(ms)} | ${f(a)} | ref(${refs.length}) ${f(b)} | solved ${a.solved}\n`);
});
