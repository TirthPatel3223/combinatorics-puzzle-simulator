/** WitEden 2x2 Megaminx: what is free where, and whether a known algorithm does what its author says. */
import { it } from 'vitest';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { dot } from '../../src/puzzle/vec';
it('minx', () => {
  const m = new Model(specOf('witeden-2x2-megaminx'));
  const kind = (i: number) => ['core', 'ring', 'edge', 'corner'][m.pieces[i].sides.slice(0, 12).filter((s) => s === -1).length];
  const play = (text: string) => { const st = State.solved(m); for (const move of parseSequence(m, text)) { const t = resolveMove(st, move); if (!t) return null; st.apply(t); } return st; };
  const moved = (st: State) => { const still = stillest(st), n: Record<string, number> = {}; m.pieces.forEach((_, i) => { if (st.orientation(i) !== still) n[kind(i)] = (n[kind(i)] ?? 0) + 1; }); return JSON.stringify(n); };
  const show = (text: string) => {
    const st = play(text); if (!st) { console.log(text, 'BLOCKED'); return; }
    const names = st.free().map((g) => m.spec.grips[g].name);
    console.log(`${text || 'solved'}: free ${names.join(' ')}; shape ${st.inShape()}, moved ${moved(st)}`);
    for (const g of ['R']) if (names.includes(g)) console.log('   stops', g, st.stops(m.gripNamed(g), 1).map((s) => ((s.angle * 180) / Math.PI).toFixed(2)).join(' '));
  };
  for (const t of ['', 'R', 'R+', 'R+ FU5+', 'R+ FU5+ R-', 'R+ FU5+ BD5+ R-', 'R+ FU R- ', 'R+ FU5+ R-', 'R FD3+']) show(t);
  const at = play('R+')!;
  for (const g of ['FU', 'BD', 'LF']) console.log(g, at.stops(m.gripNamed(g), -1).map((x) => ((x.angle * 180) / Math.PI).toFixed(2)).join(' '));
  // "Rotating centers: (fL' fR fL U fL' fR' fL U)x3", Boris on twistypuzzles.com (t=31229): U touches fL and fR, which do not touch each other.
  const own = m.spec.grips.flatMap((g, i) => (g.group === 'Sides' && State.solved(m).canTurn(i) ? [g] : []));
  const touch = (a: typeof own[0], b: typeof own[0]) => dot(a.axis, b.axis) > 0.4 && a !== b;
  const U = own.find((g) => g.name === 'FU')!;
  for (const l of own.filter((g) => touch(g, U))) for (const r of own.filter((g) => touch(g, U) && g !== l)) {
    const st = play(`(${l.name}' ${r.name} ${l.name} FU ${l.name}' ${r.name}' ${l.name} FU) x 3`)!;
    console.log(l.name, r.name, touch(l, r) ? 'touch' : 'apart', moved(st));
  }
});
