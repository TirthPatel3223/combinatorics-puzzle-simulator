import { it } from 'vitest';
import { Model } from '../../src/icosa/model';
import { specOf } from '../../src/icosa/specs';
import { State } from '../../src/icosa/state';
import { formatMove, nameTurn } from '../../src/icosa/notation';
it('d1', () => {
  const m = new Model(specOf('verypuzzle-clover-icosahedron-d1'));
  let s = State.solved(m);
  console.log('shapes', m.shapes.map((x) => `${x.count}x${x.faces.length} pts ${x.pts.length / 3}`).join(' | '), 'cuts', m.cutCount);
  m.neighbours[0][0].forEach((w, i) => { for (let b = 0; b < 32; b++) if (w & (1 << b)) console.log('nb', m.axes.findIndex((x) => x.cuts.includes(i * 32 + b)), m.axes.find((x) => x.cuts.includes(i * 32 + b))?.name); });
  // random walk timing
  let r = 7; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
  const t0 = performance.now();
  for (let k = 0; k < 30 && performance.now() - t0 < 30000; k++) {
    const f = s.free(); const all = f.filter((g) => g >> 2 < 60); const pick = all[Math.floor(rnd() * all.length)];
    const st = s.stops(pick >> 2, rnd() < 0.5 ? 1 : -1, pick & 3);
    const t = st[Math.floor(rnd() * st.length)]; if (!t) { console.log(k, 'no stop for', pick); continue; }
    const name = formatMove(m, nameTurn(s, t.turn)); s = s.clone(); s.apply(t.turn);
    console.log(k, name, 'free', s.free().length, 'out', s.outCount(), 'ms', (performance.now() - t0).toFixed(0), 'orient', (m.table as unknown as { size?: number }).size);
  }
});
