/** Which places plain turns that keep the shape carry each kind of pieces to: ONLY=id,id -> fit-out/assorted/orbits.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { kindsOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { length, mat3Vec, sub } from '../../src/puzzle/vec';
it('orbits', () => {
  const out = ASSORTED.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map(({ id }) => {
    const m = new Model(specOf(id)), k = kindsOf(m), up = m.pieces.map((_, i) => i), root = (i: number): number => (up[i] === i ? i : root(up[i]));
    m.spec.grips.forEach((g, i) => { const st = State.solved(m); if (!g.degrees || !st.canTurn(i)) return; const t = st.step(i, 1); st.apply(t); if (!st.inShape()) return; m.pieces.forEach((p, a) => { const c = mat3Vec(st.matrix(a), p.center), b = m.pieces.findIndex((q) => length(sub(q.center, c)) < 1e-3); if (b >= 0) up[root(a)] = root(b); }); });
    return `${id}: ` + [...new Set(k)].map((x) => { const own = m.pieces.flatMap((_, i) => (k[i] === x ? [root(i)] : [])); return `${own.length} in ${[...new Set(own)].map((r) => own.filter((q) => q === r).length).join('+')}`; }).join(' | ');
  });
  writeFileSync('fit-out/assorted/orbits.txt', out.join('\n') + '\n');
});
