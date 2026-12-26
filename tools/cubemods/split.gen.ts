/**
 * Rhomdo Plus: algorithms that part the halves of a split edge piece. Every state up to DEPTH turns away where a turn goes
 * between two halves is followed on both sides of that turn, and two ways to one shape make a loop.
 * PART=0 PARTS=4 npx vitest run --config tools/cubemods/vitest.config.ts tools/cubemods/split.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { Model } from '../../src/cubemods/model';
import { type Move, formatMove, nameTurn, resolveMove } from '../../src/cubemods/notation';
import { kindsOf, seededRng, stillest } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State, type Turn, type TurnDir, invertTurn } from '../../src/cubemods/state';
it('split', () => {
  const part = Number(env.PART ?? 0), parts = Number(env.PARTS ?? 1), end = Date.now() + 1000 * Number(env.SECONDS ?? 45), depth = Number(env.DEPTH ?? 2);
  const model = new Model(specOf('rhomdo-plus')), { group, grips } = model.spec, kinds = kindsOf(model), rng = seededRng(5);
  const n = grips.length, layers = model.pieces.map((p) => p.sides.slice(0, n).join()), halves: { name: string; a: number; b: number }[] = [];
  model.pieces.forEach((_, i) => model.pieces.forEach((_, j) => { if (i < j && layers[i] === layers[j]) halves.push({ name: [kinds[i], kinds[j]].sort((a, b) => a - b).join('-'), a: i, b: j }); }));
  const prints = model.pieces.map(() => new Map<number, number>()), shapes = new Map<string, number>();
  const print = (i: number, o: number) => {
    let r = prints[i].get(o);
    if (r === undefined) { const m = model.table.get(o), t = model.pieces[i].hull.map((p) => mat3Vec(m, p).map((x) => Math.round(x * 1e3 + 0.1371) || 0).join()).sort().join(';'); if (!shapes.has(t)) shapes.set(t, Math.floor(rng() * 2 ** 46)); prints[i].set(o, (r = shapes.get(t)!)); }
    return r;
  };
  const key = (st: State) => { let s = 0; for (let i = 0; i < model.pieces.length; i++) s += print(i, st.orientation(i)); return s; };
  const turnsOf = (st: State, not: number): Turn[] => st.free().flatMap((g) => (g === not ? [] : ([1, -1] as TurnDir[]).flatMap((dir) => st.stops(g, dir).filter((s) => s.angle < Math.PI + (dir > 0 ? 1e-6 : -1e-6)).map((s) => s.turn))));
  const start = State.solved(model), home = key(start), reps = grips.flatMap((g, i) => (grips.findIndex((h) => group.some((m) => dot(mat3Vec(m, h.axis), g.axis) > 0.9999)) === i ? [i] : []));
  interface Way { st: State; turns: Turn[] }
  const after = ({ st, turns }: Way, t: Turn): Way => { const s = st.clone(); s.apply(t, false); return { st: s, turns: [...turns, t] }; };
  const last = (w: Way) => w.turns[w.turns.length - 1]?.grip ?? -1;
  let level: Way[] = [{ st: start, turns: [] }];
  const seen = new Set([home]), cases: { w: Way; t: Turn; names: string }[] = [], kindsCut = new Map<string, number>();
  for (let d = 0; d <= depth; d++) {
    const next: Way[] = [];
    for (const w of level) {
      for (const t of turnsOf(w.st, last(w))) {
        if (!d && !reps.includes(t.grip)) continue;
        const names = [...new Set(halves.filter(({ a, b }) => w.st.orientation(a) === w.st.orientation(b) && w.st.sides(a)[t.grip] !== w.st.sides(b)[t.grip]).map((h) => h.name))].join(' ');
        const m = after(w, t);
        if (names) { cases.push({ w, t, names }); kindsCut.set(names, (kindsCut.get(names) ?? 0) + 1); }
        const k = key(m.st); if (d < depth && !seen.has(k)) { seen.add(k); next.push(m); }
      }
    }
    level = next;
  }
  const found = new Map<string, string>();
  const record = (turns: readonly Turn[]) => {
    const st = State.solved(model), names: string[] = [];
    for (const t of turns) { if (!st.canTurn(t.grip)) return; names.push(formatMove(model, nameTurn(st, t))); st.apply(t, false); }
    if (key(st) !== home) return;
    const parted = [...new Set(halves.filter(({ a, b }) => st.orientation(a) !== st.orientation(b)).map((h) => h.name))].sort().join(' ');
    if (!parted) return;
    const rest = stillest(st), moved = model.pieces.filter((_, i) => st.orientation(i) !== rest).length, cost = turns.length + moved / 100, old = found.get(parted);
    if (!old || cost < Number(old.split('\t')[0])) found.set(parted, `${cost}\t${turns.length}\t${moved}\t${names.join(' ')}\t${parted}`);
  };
  const back = (turns: readonly Turn[]) => [...turns].reverse().map((t) => invertTurn(model, t));
  let done = 0;
  for (const { w, t } of cases.filter((c) => !c.names.startsWith('14')).filter((_, i) => i % parts === part)) {
    if (Date.now() > end) break;
    done++;
    // Both sides of the parting turn, two turns further.
    const near = (from: Way, steps: number, by: number) => { let lv = [{ st: from.st, turns: [] as Turn[] }], all = lv; for (let k = 0; k < steps; k++) { lv = lv.flatMap((x) => (Date.now() > end || lv.length > 6000) && k > 1 ? [] : turnsOf(x.st, k ? last(x) : by).map((u) => after(x, u))); all = [...all, ...lv]; } return all; };
    const here = near(w, Number(env.HERE ?? 2), t.grip), there = near(after(w, t), Number(env.THERE ?? 3), t.grip), at = new Map<number, Way[]>();
    for (const x of here) { const k = key(x.st); at.set(k, [...(at.get(k) ?? []), x]); }
    const far = new Map<number, Way>();
    for (const y of there) { const k = key(y.st), o = far.get(k); if (!o) far.set(k, y); else record([...w.turns, t, ...y.turns, ...back(o.turns), invertTurn(model, t), ...back(w.turns)]); }
    for (const y of there) for (const x of at.get(key(y.st)) ?? []) record([...w.turns, t, ...y.turns, ...back(x.turns), ...back(w.turns)]);
  }
  writeFileSync(`fit-out/cubemods/split-${part}.txt`, `cases ${cases.length} ${JSON.stringify([...kindsCut])} done ${done}\n${[...found.values()].join('\n')}\n`);
});
