import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { Model } from '../../src/prisms/model';
import { specOf } from '../../src/prisms/specs';
import { State, type TurnDir } from '../../src/prisms/state';
it('dbg', () => {
  const out = (s: string) => appendFileSync('fit-out/prisms/dbg.txt', s + '\n');
  const model = new Model(specOf('jumble-prism-1'));
  model.pieces.forEach((p, i) => out(`${i} hull ${p.hull.length} walls ${p.walls.length} sides ${[...p.sides].join()} ${JSON.stringify(p.hull.map((q) => q.map((x) => +x.toFixed(4))))}`));
  // walk at random; compare the engine's sides with sides worked out from the matrix, and look for drift
  const st = State.solved(model);
  let worst = 0, wrong = 0, gapMin = 1;
  for (let k = 0; k < 4000; k++) {
    const f = st.free(); const g = f[Math.floor(Math.random() * f.length)];
    const s = st.stops(g, 1 as TurnDir); if (!s.length) { out(`no stops for free layer ${g}`); break; }
    st.apply(s[Math.floor(Math.random() * s.length)].turn);
    model.pieces.forEach((p, i) => { const m = st.matrix(i);
      worst = Math.max(worst, Math.abs(m[0] * m[0] + m[1] * m[1] + m[2] * m[2] - 1), Math.abs(m[0] * m[3] + m[1] * m[4] + m[2] * m[5]));
      model.spec.grips.forEach((gr, h) => { const c = gr.region[0][0]; if (c.kind !== 'plane') return; const q = p.hull.map((v) => dot(c.n, mat3Vec(m, v)) - c.d); const v = q.every((x) => x > -1e-5) ? 1 : q.every((x) => x < 1e-5) ? -1 : 0;
        const pen = Math.min(Math.max(...q), -Math.min(...q)); if (pen > 1e-7) gapMin = Math.min(gapMin, pen);
        if (v !== st.sides(i)[h]) { if (wrong++ < 5) out(`piece ${i} grip ${h}: engine ${st.sides(i)[h]} true ${v} ${q.map((x) => x.toFixed(5))}`); } }); });
  }
  out(`drift ${worst}, wrong sides ${wrong}, smallest real crossing ${gapMin}, orientations ${model.table.size}`);
});
