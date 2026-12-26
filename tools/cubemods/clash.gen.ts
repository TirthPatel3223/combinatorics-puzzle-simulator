/**
 * Whether scrambles only make turns a real puzzle allows: points all over the body, sampled apart from the model's own, must
 * lie clear on one side of the layer that turns. ONLY=id,id -> fit-out/cubemods/clash.txt, the deepest any reached across.
 */
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { scramble, seededRng } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
import { gap } from '../../src/cubemods/surface';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
it.each(CUBEMODS.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', (id) => {
  const m = new Model(specOf(id)), rng = seededRng(5), R = m.radius, of = new Map(m.pieces.map((p, i) => [p.sides.join(), i])), pts: Vec3[][] = m.pieces.map(() => []);
  for (let n = 0; n < 30000; n++) {
    const p: Vec3 = [0, 1, 2].map(() => (2 * rng() - 1) * R) as Vec3;
    if (m.spec.shell && gap(m.spec.shell, p) >= 0 ? m.spec.body.some((f) => !f.inner && gap(f.s, p) > 0) : m.spec.body.some((f) => (!m.spec.shell || f.inner) && gap(f.s, p) > 0)) continue;
    const i = of.get(m.sidesOf(p)?.join() ?? ''); if (i !== undefined && !m.pieces[i].hidden && (!m.spec.hub || m.spec.hub(p))) pts[i].push(p);
  }
  let worst = 0, where = '', turns = 0;
  for (let s = 0; s < 3; s++) {
    const sc = scramble(m, seededRng(100 + s)), st = State.solved(m);
    for (const t of sc.turns) {
      const g = m.spec.grips[t.grip], inside = new Set(st.members(t.grip)), region = g.hold ?? g.region;
      if (!m.spec.slots) m.pieces.forEach((_, i) => { const M = st.matrix(i); for (const p of pts[i]) { const q = mat3Vec(M, p); let d = Infinity; for (const [f, side] of region) d = Math.min(d, gap(f, q) * side); const over = inside.has(i) ? -d : d; if (over > worst) { worst = over; where = `${t.name} at turn ${sc.turns.indexOf(t)}, piece ${i}`; } } });
      if (!st.apply(t)) where += ` BLOCKED ${t.name}`;
      turns++;
    }
  }
  appendFileSync('fit-out/cubemods/clash.txt', `${id}: ${pts.reduce((n, l) => n + l.length, 0)} points, ${turns} turns, deepest ${worst.toFixed(4)} ${worst > 0.004 ? where : ''}\n`);
});
