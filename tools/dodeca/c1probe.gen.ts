/**
 * npx vite-node tools/dodeca/c1probe.gen.ts
 * Megaminx Ball C1: its pieces; how far pieces stand across the cuts, in millimetres, where a turn is blocked and where it is free;
 * and whether the corner cycle of PeteTheGeek196's tutorial, (R' L R L') D (L R' L' R) D', runs, and what it moves.
 */
import { mat3Vec } from '../../src/puzzle/vec';
import { placeTurn } from '../../src/dodeca/hexmix';
import { STRADDLE_TOL, dodecaModel } from '../../src/dodeca/model';
import { distanceTo } from '../../src/dodeca/region';
import { generateScramble } from '../../src/dodeca/scramble';
import { DodecaState, spotsOf } from '../../src/dodeca/state';

const t0 = Date.now();
const model = dodecaModel('verypuzzle-megaminx-ball-c1');
const names = (k: number) => model.kinds[k].inside.map((c) => model.caps[c].id).join('+') || 'core';
console.log(`${Date.now() - t0} ms, ${model.pieces.length} pieces with the core, ${spotsOf(model).flat().length} stickers`);
console.log(model.kinds.map((k, i) => `${names(i)} x${k.at.length} ${k.volume.toFixed(4)}${k.lumps > 1 ? ' LUMPS' : ''}`).join(', '));

/** Millimetres by which the piece that is most in the way stands on either side of the cut. */
const across = (s: DodecaState, grip: number): number => {
  const cap = model.caps.find((c) => c.id === model.grips[grip].id)!;
  return Math.max(...model.pieces.slice(0, model.surface).map((p) => {
    let [lo, hi] = [0, 0];
    const m = s.matrix(p.id);
    for (const q of p.points) {
      const d = distanceTo(cap.region, mat3Vec(m, q));
      if (d < lo) lo = d;
      if (d > hi) hi = d;
    }
    return Math.min(-lo, hi);
  })) / model.mm;
};
const free: number[] = [];
const blocked: number[] = [];
for (let seed = 1; seed <= 3; seed++) {
  const s = DodecaState.solved(model);
  for (const [i, t] of generateScramble(model, seed).turns.entries()) {
    s.apply(t);
    if (i < 100) for (const x of model.grips) (s.canTurn(x.index) ? free : blocked).push(across(s, x.index));
  }
}
const sorted = blocked.sort((a, b) => a - b);
console.log(`tolerance ${(STRADDLE_TOL / model.mm).toFixed(3)} mm; free: ${free.length}, most across ${Math.max(...free).toFixed(3)} mm; blocked: ${blocked.length}, least across ${sorted.slice(0, 5).map((x) => x.toFixed(2)).join(' ')} mm, median ${sorted[sorted.length >> 1].toFixed(2)} mm`);

/** The corner cycle from states a scramble goes through: a hexagon's rows have to be out of the way first, as he says. */
const placesOf = (grip: number) => model.grips[grip].stops ?? model.grips[grip].order;
const pentagons = model.grips.filter((x) => !x.stops);
const near = (a: readonly number[], b: readonly number[]) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] - Math.sqrt(0.2)) < 1e-6;
const kinds = new Map<string, number>();
const shown = new Set<string>();
for (let seed = 1; seed <= 6; seed++) {
  const at = DodecaState.solved(model);
  for (const [i, turn] of generateScramble(model, seed).turns.entries()) {
    at.apply(turn);
    const open = pentagons.filter((x) => at.canTurn(x.index));
    for (const r of open) for (const l of open) if (near(r.n, l.n)) for (const [x, y] of [[-1, 1], [1, -1]]) {
      const s = at.clone();
      const go = (state: DodecaState, grip: number, k: number): boolean => {
        const of = placesOf(grip);
        return state.canTurn(grip) && state.apply(placeTurn(model, grip, ((k % of) + of) % of)).ok;
      };
      if (![[r, x], [l, y], [r, -x], [l, -y]].every(([g, k]) => go(s, (g as typeof r).index, k as number))) continue;
      for (const d of model.grips) if (d !== r && d !== l && s.canTurn(d.index)) for (let n = 1; n < placesOf(d.index); n++) {
        const t = s.clone();
        go(t, d.index, n);
        if (![[l, y], [r, x], [l, -y], [r, -x], [d, -n]].every(([g, k]) => go(t, (g as typeof r).index, k as number))) continue;
        const moved = model.pieces.filter((p) => p.id < model.surface && t.orients[p.id] !== at.orients[p.id]);
        const what = `${d.stops ? 'hexagon' : 'pentagon'} third: ${['', 'centres', 'edges', 'corners'].map((w, c) => [w, moved.filter((p) => model.kinds[p.kind].inside.length === c).length] as const).filter(([, c]) => c).map(([w, c]) => `${c} ${w}`).join(' + ') || 'nothing moves'}`;
        kinds.set(what, (kinds.get(what) ?? 0) + 1);
        if (!shown.has(what)) {
          shown.add(what);
          console.log(`  seed ${seed} after ${i + 1}: (${r.id}${x} ${l.id}${y} back) ${d.id}${n} (${l.id}${y} ${r.id}${x} back) back: ${moved.map((p) => names(p.kind)).join(', ')}`);
        }
      }
    }
  }
}
console.log([...kinds].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${n} x ${k}`).join('\n'), '\n', Date.now() - t0, 'ms');
