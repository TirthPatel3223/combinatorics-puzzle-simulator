import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { etoModel } from '../../src/eto/pieces';
import { EtoState, type EtoTurn, invertTurn } from '../../src/eto/state';
/**
 * Looks for short sequences that keep the octahedron whole and carry long triangles to another set:
 * part turns P, a few half turns H, then P undone. -> fit-out/edgeturn/search.txt
 */
const model = etoModel();
it('search', () => {
  const flats = model.pieces.filter((p) => p.kind === 'flat').map((p) => p.id);
  const home = (s: EtoState, i: number) => {
    const m = s.matrix(i);
    const c = model.pieces[i].centroid;
    const v = [0, 3, 6].map((r) => m[r] * c[0] + m[r + 1] * c[1] + m[r + 2] * c[2]);
    return model.pieces.reduce((b, p) => (Math.hypot(p.centroid[0] - v[0], p.centroid[1] - v[1], p.centroid[2] - v[2]) < 1e-3 ? p.id : b), -1);
  };
  const par = model.pieces.map((p) => p.id);
  const f = (i: number): number => (par[i] === i ? i : (par[i] = f(par[i])));
  for (const g of model.grips) {
    const s = EtoState.solved(model);
    s.apply(s.halfTurn(g.index)!);
    for (const p of model.pieces) par[f(p.id)] = f(home(s, p.id));
  }
  const found = new Map<string, { cross: number; moved: number; n: number; kinds: string }>();
  const seenStates = new Set<string>();
  const deadline = Date.now() + 45_000;
  const middle = (s: EtoState, prefix: EtoTurn[], mid: EtoTurn[], depth: number) => {
    if (mid.length) {
      const e = s.clone();
      let ok = true;
      for (const t of [...prefix].reverse()) {
        const u = invertTurn(t);
        if (!e.allows(u)) { ok = false; break; }
        e.apply(u);
      }
      if (ok && e.isShape()) {
        const key = [...e.orients].join();
        if (!seenStates.has(key)) {
          seenStates.add(key);
          const cross = flats.filter((i) => f(home(e, i)) !== f(i)).length;
          const kinds: Record<string, number> = {};
          for (const p of model.pieces) if (p.stickers.length && e.orients[p.id]) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
          const word = (t: EtoTurn) => (Math.abs(Math.abs(t.angle) - Math.PI) < 1e-6 ? model.grips[t.grip].id : `${model.grips[t.grip].id}${t.angle > 0 ? '+' : '-'}${Math.abs(t.angle) > 1.4 ? 2 : ''}`);
          found.set([...prefix, ...mid].map(word).join(' '), { cross, moved: Object.values(kinds).reduce((a, b) => a + b, 0), n: 2 * prefix.length + mid.length, kinds: JSON.stringify(kinds) });
        }
      }
    }
    if (!depth || Date.now() > deadline) return;
    for (const g of s.flippable()) {
      if (mid.length && mid[mid.length - 1].grip === g) continue;
      if (!mid.length && prefix[prefix.length - 1].grip === g) continue;
      const t = s.halfTurn(g)!;
      const e = s.clone();
      e.apply(t);
      middle(e, prefix, [...mid, t], depth - 1);
    }
  };
  const uf = model.gripById.get('UF')!.index;
  const s1 = EtoState.solved(model);
  const first = s1.stops(uf, 1).slice(0, 1);
  for (const a of first) {
    const s = s1.clone();
    s.apply(a.turn);
    middle(s, [a.turn], [], 2);
    for (const g of s.freeGrips()) {
      if (g === uf) continue;
      for (const b of [...s.stops(g, 1), ...s.stops(g, -1)]) {
        if (b.angle > 3) continue;
        const e = s.clone();
        e.apply(b.turn);
        middle(e, [a.turn, b.turn], [], 3);
      }
    }
  }
  const rows = [...found].sort((x, y) => y[1].cross / y[1].n - x[1].cross / x[1].n || x[1].n - y[1].n);
  writeFileSync('fit-out/edgeturn/search.txt', `${rows.length} found, time left ${deadline - Date.now()}\n` + rows.slice(0, 60).map(([k, v]) => `${v.cross} cross, ${v.moved} moved, ${v.n} moves: ${k}  ${v.kinds}`).join('\n'));
});
