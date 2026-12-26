/** Of the algorithms search.gen.ts found: those that carry pieces between the orbits of the plain turns. ID=qiyi-clover-cube -> fit-out/assorted/cross-<id>.txt */
import { readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { kindsOf, stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { length, mat3Transpose, mat3Vec, sub } from '../../src/puzzle/vec';
it('cross', () => {
  const id = env.ID as AssortedId, m = new Model(specOf(id)), k = kindsOf(m), up = m.pieces.map((_, i) => i), root = (i: number): number => (up[i] === i ? i : root(up[i]));
  const landed = (st: State) => { const back = mat3Transpose(m.table.get(stillest(st))); return m.pieces.map((p, a) => { const c = mat3Vec(back, mat3Vec(st.matrix(a), p.center)); return m.pieces.findIndex((q) => length(sub(q.center, c)) < 1e-3); }); };
  m.spec.grips.forEach((g, i) => { const st = State.solved(m); if (!g.degrees || !st.canTurn(i)) return; st.apply(st.step(i, 1)); if (st.inShape()) landed(st).forEach((b, a) => { if (b >= 0) up[root(a)] = root(b); }); });
  const lines = readFileSync(`fit-out/assorted/algs-${id}.txt`, 'utf8').split('\n').slice(1), out: string[] = [], had = new Set<string>();
  for (const l of lines) {
    const [n, moved, by, text] = l.split('\t'); if (!text) continue;
    const st = State.solved(m); for (const x of parseSequence(m, text)) st.apply(resolveMove(st, x)!, false);
    const to = landed(st), cross = [...new Set(k)].map((x) => to.filter((b, a) => k[a] === x && b >= 0 && root(b) !== root(a)).length), lost = to.filter((b) => b < 0).length;
    const key = `${by} cross ${cross.join('/')} lost ${lost}`; if (had.has(key)) continue; had.add(key); out.push(`${n}\t${moved}\t${key}\t${text}`);
  }
  writeFileSync(`fit-out/assorted/cross-${id}.txt`, out.join('\n') + '\n');
});
