/** Which layers scrambles turn, and which pieces never move: ONLY=id,id SEEDS=30 -> fit-out/assorted/turned-<id>.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { homeShare, scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it.each(env.ONLY!.split(',').map((x) => [x]))('%s', (id) => {
  const m = new Model(specOf(id as AssortedId)), n = Number(env.SEEDS ?? 30);
  const by = m.spec.grips.map(() => 0), home = m.pieces.map(() => 0), places = m.pieces.map(() => new Set<string>()), curve: number[] = [];
  let ms = 0, free = 0, most = 0, len = 0;
  for (let s = 0; s < n; s++) {
    const t = performance.now(), sc = scramble(m, seededRng(s)), took = performance.now() - t; ms += took / n; most = Math.max(most, took); len += sc.turns.length / n;
    const st = State.solved(m);
    sc.turns.forEach((x, i) => { by[x.grip]++; if (!st.apply(x)) throw new Error('blocked'); if ((i + 1) % 10 === 0) curve[(i + 1) / 10 - 1] = (curve[(i + 1) / 10 - 1] ?? 0) + homeShare(st) / n; });
    free += st.free().length / n;
    m.pieces.forEach((_, i) => { const o = st.orientation(i); if (o === State.solved(m).orientation(i)) home[i]++; const M = st.matrix(i), c = m.pieces[i].center; places[i].add([0, 1, 2].map((r) => (M[3 * r] * c[0] + M[3 * r + 1] * c[1] + M[3 * r + 2] * c[2]).toFixed(1)).join()); });
  }
  const by3 = (k: number) => m.pieces.flatMap((p, i) => (p.faces.length === k ? [i] : []));
  writeFileSync(`fit-out/assorted/turned-${id}.txt`, `${id}: ${len.toFixed(0)} turns, ${ms.toFixed(0)} ms (most ${most.toFixed(0)}), free at the end ${free.toFixed(1)}\n  turns a scramble: ${m.spec.grips.map((g, i) => `${g.name} ${(by[i] / n).toFixed(1)}`).join(', ')}\n  at home after 10, 20, ... turns: ${curve.map((x) => x.toFixed(2)).join(' ')}\n${[1, 2, 3].map((k) => `  pieces of ${k}: ${by3(k).length}, at home ${(by3(k).reduce((a, i) => a + home[i], 0) / n / Math.max(1, by3(k).length)).toFixed(3)}, most often ${Math.max(...by3(k).map((i) => home[i] / n)).toFixed(2)}, places reached ${Math.min(...by3(k).map((i) => places[i].size))}-${Math.max(...by3(k).map((i) => places[i].size))}`).join('\n')}\n`);
});
