import { it } from 'vitest';
import { neighbours } from '../../src/tetra/mixing';
import { tetraModel } from '../../src/tetra/pieces';
import { TetraState, type TetraTurn, invertTurn } from '../../src/tetra/state';
/** Trefoil: quarter turns of the halves that leave a cap able to turn with a corner piece parted from its triangles. */
it('breaks', () => {
  const m = tetraModel('limcube-trefoil-2');
  const pairs = neighbours(m).filter((p) => p.kind === 'AB' || p.kind === 'AC' || p.kind === 'AD' || p.kind === 'AE');
  const kinds = new Map<string, number>(); neighbours(m).forEach((p) => kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1));
  console.log('pairs', [...kinds].join(' '));
  const halves = ['UL', 'UR', 'UB'].map((g) => m.gripById.get(g)!.index), caps = m.grips.filter((g) => g.order === 3).map((g) => g.index);
  const best = new Map<string, { n: number; words: string; shape: boolean }>();
  let count = 0;
  const walk = (s: TetraState, seq: TetraTurn[], depth: number) => {
    if (seq.length > 1) for (const c of caps) if (s.canTurn(c)) for (const k of [1, 2]) {
      const t = s.clone(), turn = t.stepTurn(c, k); t.apply(turn);
      let ok = true; for (const u of seq.slice().reverse()) if (!t.apply(invertTurn(u)).ok) { ok = false; break; }
      if (!ok) continue;
      count++;
      const lost = pairs.filter((p) => t.orients[p.a] !== t.orients[p.b]); const by = new Map<string, number>(); lost.forEach((p) => by.set(p.kind, (by.get(p.kind) ?? 0) + 1));
      const key = `${seq.length} ${[...by].sort().join(' ')} ${t.isShape() ? 'shape' : 'out ' + t.protruding()}`;
      if (!best.has(key)) best.set(key, { n: lost.length, shape: t.isShape(), words: [...seq, turn].map((x) => x.label).join(' ') });
    }
    if (seq.length === depth) return;
    for (const h of halves) { if (seq.length && seq[seq.length - 1].grip === h) continue; for (const k of [1, 2, 3]) { const n = s.clone(), t = n.stepTurn(h, k); n.apply(t); walk(n, [...seq, t], depth); } }
  };
  walk(TetraState.solved(m), [], 4);
  console.log('tried', count, 'pairs of a corner piece', pairs.length);
  for (const [k, v] of [...best].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log(k, '|', v.words);
});
