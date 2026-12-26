import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { FACES } from '../../src/eto/config';
import { etoModel } from '../../src/eto/pieces';
import { EtoState } from '../../src/eto/state';
/** Every state one or two turns from solved, for tools/eto/jumblestate.py -> fit-out/edgeturn/states.json */
it('states', () => {
  const model = etoModel();
  const out: { moves: string[]; orients: number[] }[] = [];
  const seen = new Set<string>();
  const walk = (s: EtoState, moves: string[], depth: number) => {
    const key = [...s.orients].join();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ moves, orients: [...s.orients].slice(0, model.surface) });
    if (!depth) return;
    for (const g of s.freeGrips()) {
      for (const t of [...s.stops(g, 1), ...s.stops(g, -1)]) {
        const e = s.clone();
        e.apply(t.turn);
        walk(e, [...moves, t.turn.label], depth - 1);
      }
    }
  };
  walk(EtoState.solved(model), [], Number(process.env.DEPTH ?? 2));
  const mats = Array.from({ length: model.table.size }, (_, i) => model.table.get(i));
  const pieces = model.pieces.slice(0, model.surface).map((p) => ({
    kind: p.kind,
    stickers: p.stickers.map((s) => ({ face: FACES[s.face].key, n: s.normal, at: s.verts.reduce((a, v) => a.map((x, i) => x + v[i] / s.verts.length / model.k), [0, 0, 0]) })),
  }));
  writeFileSync('fit-out/edgeturn/states.json', JSON.stringify({ mats, pieces, states: out }));
});
