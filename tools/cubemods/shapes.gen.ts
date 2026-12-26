/** Counts the shapes the Jumble Prism can take, to compare with Matt Galla's count (museum 2973). */
import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { mat3Vec } from '../../src/puzzle/vec';
import { Model } from '../../src/cubemods/model';
import { specOf } from '../../src/cubemods/specs';
import { State, type TurnDir } from '../../src/cubemods/state';
it('shapes', () => {
  const model = new Model(specOf('jumble-prism-1'));
  const group = model.spec.group.map((m) => model.table.intern(m));
  const prints = new Map<string, string>();
  const ids = new Map<string, number>();
  const mirror = [1, -1];
  const print = (piece: number, o: number, y: number) => {
    const k = `${piece},${o},${y}`;
    let s = prints.get(k);
    if (!s) {
      const m = model.table.get(o);
      const t = model.pieces[piece].hull.map((p) => mat3Vec(m, p)).map((p) => [p[0], y * p[1], p[2]].map((x) => Math.round(x * 1e3 + 0.1371) + 0).join()).sort().join(';');
      if (!ids.has(t)) ids.set(t, ids.size);
      prints.set(k, (s = String(ids.get(t))));
    }
    return s;
  };
  const key = (st: State, y: number) => group.map((g) => model.pieces.map((_, i) => print(i, model.table.mul(g, st.orientation(i)), y)).sort().join()).sort()[0];
  const start = State.solved(model);
  const seen = new Map<string, State>([[key(start, 1), start]]);
  const free: Record<number, number> = {};
  let single = 0;
  for (const st of seen.values()) {
    const f = st.free();
    free[f.length] = (free[f.length] ?? 0) + 1;
    if (f.length === 1) single++;
    for (const g of f) for (const dir of [1, -1] as TurnDir[]) for (const s of st.stops(g, dir)) {
      const next = st.clone();
      next.apply(s.turn);
      const k = key(next, 1);
      if (!seen.has(k) && seen.size < 20000) seen.set(k, next);
    }
  }
  const chiral = new Set([...seen.values()].map((s) => mirror.map((y) => key(s, y)).sort()[0]));
  appendFileSync('fit-out/cubemods/probe.txt', `shapes ${seen.size}, mirror images as one ${chiral.size}, that can turn more than one layer ${seen.size - single}, orientations ${model.table.size}, layers free ${JSON.stringify(free)}\n`);
});
