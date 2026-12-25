import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { etoModel } from '../../src/eto/pieces';
import { EtoState } from '../../src/eto/state';
import { mulberry32 } from '../../src/puzzle/moves';
const model = etoModel();
const OUT = 'fit-out/edgeturn/explore.txt';
writeFileSync(OUT, '');
const say = (...x: unknown[]) => appendFileSync(OUT, x.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' ') + '\n');
const d = (a: number) => ((a * 180) / Math.PI).toFixed(2);
it('explore', () => {
  const n: Record<string, number> = {};
  for (const p of model.pieces) n[p.kind] = (n[p.kind] ?? 0) + 1;
  say(n, model.stickerCount, model.surface);
  const s0 = EtoState.solved(model);
  say('solved UF+', s0.stops(0, 1).map((x) => x.turn.label + ' ' + d(x.angle)), 'UF-', s0.stops(0, -1).map((x) => d(x.angle)), 'moving', s0.parts(0).moving.length);
  for (const k of [0, 1]) {
    const s = s0.clone();
    s.apply(s.stops(0, 1)[k].turn);
    say('after', s0.stops(0, 1)[k].turn.label, 'clear', model.grips.filter((g) => s.isClear(g.index)).map((g) => g.id).join(' '), '| flip', s.flippable().map((g) => model.grips[g].id).join(' '), '| free', s.freeGrips().map((g) => model.grips[g].id).join(' '));
    for (const g of s.freeGrips()) say('   ', model.grips[g].id, s.isClear(g), '+', s.stops(g, 1).map((x) => d(x.angle)).join(' '), '-', s.stops(g, -1).map((x) => d(x.angle)).join(' '));
  }
  orbitsAndAlgs();
  // random walks
  const t0 = Date.now();
  let steps = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const rng = mulberry32(seed);
    const s = s0.clone();
    const log: string[] = [];
    let last = -1;
    for (let i = 0; i < 40; i++) {
      const free = s.freeGrips().filter((g) => g !== last);
      if (!free.length) break;
      const g = free[Math.floor(rng() * free.length)];
      const st = [...s.stops(g, 1), ...s.stops(g, -1)];
      const t = st[Math.floor(rng() * st.length)].turn;
      const clear = s.isClear(g);
      s.apply(t);
      last = g;
      steps++;
      log.push(`${t.label}${clear ? '' : '*'}(${s.freeGrips().length})`);
    }
    say(seed, log.join(' '), 'protruding', s.protruding(), 'orients', new Set(s.orients).size);
  }
  say('ms per step', (Date.now() - t0) / steps, model.table.size);
});
function run(text: string, s = EtoState.solved(model)) {
  for (const w of text.split(' ')) {
    const [, id, sg, n] = /^([A-Z]+)([+-]?)(\d?)$/.exec(w)!;
    const g = model.gripById.get(id)!.index;
    const st = sg ? s.stops(g, sg === '+' ? 1 : -1)[Number(n || 1) - 1] : s.stops(g, 1).find((x) => x.turn.label === id);
    const t = st?.turn ?? (sg ? null : s.halfTurn(g));
    if (!t) return null;
    s.apply(t);
  }
  return s;
}
/** slot of each piece when the shape is whole: index of the home piece whose centroid is there */
function changed(s: EtoState) {
  const n: Record<string, number> = {};
  for (const p of model.pieces) {
    if (!p.stickers.length || s.orients[p.id] === 0) continue;
    n[p.kind] = (n[p.kind] ?? 0) + 1;
  }
  return n;
}
function orbitsAndAlgs() {
  // orbits under half turns
  const at = (v: readonly number[]) => v.map((x) => Math.round(x * 1e4) + 0).join();
  const slot = new Map(model.pieces.map((p) => [at(p.centroid), p.id]));
  const par = model.pieces.map((p) => p.id);
  const f = (i: number): number => (par[i] === i ? i : (par[i] = f(par[i])));
  for (const g of model.grips) {
    const s = EtoState.solved(model);
    s.apply(s.halfTurn(g.index)!);
    for (const p of model.pieces) {
      const m = s.matrix(p.id);
      const c = [0, 3, 6].map((r) => m[r] * p.centroid[0] + m[r + 1] * p.centroid[1] + m[r + 2] * p.centroid[2]);
      par[f(p.id)] = f(slot.get(at(c))!);
    }
  }
  const o = new Map<number, number[]>();
  for (const p of model.pieces) o.set(f(p.id), [...(o.get(f(p.id)) ?? []), p.id]);
  say('orbits', [...o.values()].map((x) => `${model.pieces[x[0]].kind}:${x.length}`).join(' '));
  for (const a of ['UF UR UF UR UF UR', 'UL- FR- UF FR+ UL+', 'UF+ UL UF-', 'UF+ UL UF- UL', 'UR+ UF- UR- UF+', 'UF UR FR UF', 'FR FL FR FL', 'UF UR UF FR UF UR UF FR']) {
    const s = run(a);
    if (!s) { say(a, 'blocked'); continue; }
    say(a, 'shape', s.isShape(), 'changed', changed(s), 'free', s.freeGrips().length, 'flip', s.flippable().length);
  }
}
