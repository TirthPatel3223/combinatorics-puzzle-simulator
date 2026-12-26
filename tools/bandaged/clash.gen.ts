/** Random turns of joined puzzles: do pieces of different ones ever run into each other? ONLY=ids STEPS=n */
import { appendFileSync, rmSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { Collider } from '../../src/bandaged/collide';
import { Model } from '../../src/bandaged/model';
import { formatTurn } from '../../src/bandaged/notation';
import { mulberry32 } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State } from '../../src/bandaged/state';
const file = `fit-out/bandaged/clash${env.PART ?? ''}.txt`;
rmSync(file, { force: true });
it.each(BANDAGED.filter((p) => (env.ONLY ? env.ONLY.split(',').includes(p.id) : p.category === 'joined')).map((p) => [p.id] as const))('%s', (id) => {
  const spec = env.RULE ? specOf(id) : { ...specOf(id), rule: undefined };
  const model = new Model(spec);
  const col = new Collider(model, Number(env.TOL ?? 0.04));
  const rng = mulberry32(3);
  let s = State.solved(model);
  const hits = new Map<string, number>();
  let n = 0;
  const until = performance.now() + Number(env.MS ?? 8000);
  let still = 0;
  while (performance.now() < until && n < Number(env.STEPS ?? 400)) {
    const f = [...s.free()];
    const grip = f[Math.floor(rng() * f.length)];
    const st = s.stops(grip);
    const steps = st[Math.floor(rng() * st.length)];
    const hit = col.meet(s, { grip, steps }, s.members(grip)!);
    if (hit) hits.set(`${formatTurn(model, { grip, steps })}: ${hit.map((i) => `${i}${model.pieces[i].kind}/${model.pieces[i].parts?.map((p) => p.body)}`).join(' x ')}`, 1);
    s.apply({ grip, steps }, false);
    n++;
    if (n % 25 === 0 && col.crowded(s)) still++;
    if (n % 60 === 0) s = State.solved(model);
  }
  appendFileSync(file, `${id}: ${n} turns, ${hits.size} clashes, ${still} crowded | ${[...hits.keys()].slice(0, 4).join('; ')}\n`);
});
