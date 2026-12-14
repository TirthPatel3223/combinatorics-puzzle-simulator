/**
 * Random search for cube-keeping sequences. Prints the shortest finds that part twin halves.
 *   npx vitest run -c tools/skewby-extreme/vitest.config.ts search --reporter=verbose --silent=false
 */
import { it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { mat3Transpose, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { EDGES, CORNERS, insideBounds } from '../../src/skewbyextreme/geometry';
import { type AppliedTurn, invertTurn, labelFor } from '../../src/skewbyextreme/notation';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { ExtremeState } from '../../src/skewbyextreme/state';

const RAD = Math.PI / 180;
const model = buildModel();

/** Twin pairs: the two halves of an edge's middle piece. */
function twinPairs(): Array<[number, number]> {
  const homes = model.pieces.map((p) => mat3Transpose(p.home));
  const out: Array<[number, number]> = [];
  model.pieces.forEach((p, i) => {
    if (p.kind !== 'twinR') return;
    const sh = model.shapes[p.shape];
    // an interior direction of this piece (mean of sampled directions inside it), mirrored across its twin plane
    let sum: Vec3 = [0, 0, 0];
    for (let k = 0; k < 4000; k++) {
      const v: Vec3 = [Math.random() * 2 - 1, Math.random() * 2 - 1, 0.3 + Math.random()];
      const l = Math.hypot(...v);
      const d: Vec3 = [v[0] / l, v[1] / l, v[2] / l];
      if (insideBounds(sh.region.bounds, d)) sum = [sum[0] + d[0], sum[1] + d[1], sum[2] + d[2]];
    }
    const sl = Math.hypot(...sum);
    const mirrored: Vec3 = [-sum[0] / sl, sum[1] / sl, sum[2] / sl];
    const wm = mat3Vec(p.home, mirrored);
    model.pieces.forEach((q, j) => {
      if (q.kind === 'twinL' && insideBounds(model.shapes[q.shape].region.bounds, mat3Vec(homes[j], wm))) out.push([i, j]);
    });
  });
  return out;
}
const pairs = twinPairs();
const parted = (st: ExtremeState) => pairs.filter(([i, j]) => st.orient[i] !== st.orient[j]).length;

/** All single moves legal in a state: every free turn, both ways, at every stop (<= 180 deg). */
function moves(st: ExtremeState): AppliedTurn[] {
  const out: AppliedTurn[] = [];
  for (const turn of st.freeTurns()) {
    for (const dir of [1, -1] as const) {
      for (const x of st.stops(turn, dir).filter((y) => Math.abs(y.angle) <= Math.PI + 1e-6)) {
        out.push({ turn, angle: x.angle, c: x.c, s: x.s, label: labelFor(turn, dir, Math.abs(x.angle) / RAD) });
      }
    }
  }
  return out;
}
const run = (st: ExtremeState, seq: AppliedTurn[]): ExtremeState | null => {
  const c = st.clone();
  try { for (const t of seq) c.apply(t); } catch { return null; }
  return c;
};

it('searches conjugates and commutators', () => {
  console.log('twin pairs', pairs.length);
  const solved = ExtremeState.solved(model);
  const seen = new Set<string>();
  const hits: Array<{ form: string; moves: string; len: number; parted: number; changed: number }> = [];
  const record = (form: string, seq: AppliedTurn[], st: ExtremeState) => {
    if (!st.isCubeShape() || st.isHome()) return;
    const key = Array.from(st.orient).join(',');
    if (seen.has(key)) return;
    seen.add(key);
    hits.push({ form, moves: seq.map((t) => t.label).join(' '), len: seq.length, parted: parted(st), changed: st.orient.filter((g) => g !== 0).length });
  };
  // A from the two turn classes (an edge, a corner): the others follow by symmetry
  const firsts = moves(solved).filter((t) => t.turn === 'UF' || t.turn === 'UFR');
  console.log('A moves', firsts.length);
  const t0 = Date.now();
  outer: for (const A of firsts) {
    const afterA = run(solved, [A])!;
    for (const B of moves(afterA)) {
      const Ai = invertTurn(A), Bi = invertTurn(B);
      const afterB = run(afterA, [B]);
      if (!afterB) continue;
      const conj = run(afterB, [Ai]);
      if (conj) record('conjugate', [A, B, Ai], conj);
      const comm = conj ? run(conj, [Bi]) : null;
      if (comm) record('commutator', [A, B, Ai, Bi], comm);
      // nested: a second inner move C
      for (const C of moves(afterB)) {
        if (Date.now() - t0 > 380_000) break outer;
        const Ci = invertTurn(C);
        const afterC = run(afterB, [C]);
        if (!afterC) continue;
        const f1 = run(afterC, [Bi, Ai]);
        if (f1) record('A B C B\' A\'', [A, B, C, Bi, Ai], f1);
        const f2 = run(afterC, [Bi, Ci, Ai]);
        if (f2) record('A B C B\' C\' A\'', [A, B, C, Bi, Ci, Ai], f2);
        const f3 = run(afterC, [Ci, Bi, Ai]);
        if (f3) record('A B C C\' B\' A\' (trivial?)', [A, B, C, Ci, Bi, Ai], f3);
      }
    }
  }
  console.log('seconds', Math.round((Date.now() - t0) / 1000), 'cube-keeping distinct', hits.length);
  const withTwins = hits.filter((h) => h.parted > 0).sort((a, b) => a.len - b.len || b.parted - a.parted);
  console.log('that part twins', withTwins.length);
  for (const h of withTwins.slice(0, 20)) console.log(`${h.form} parted ${h.parted} changed ${h.changed}  ${h.moves}`);
  const others = hits.filter((h) => h.parted === 0).sort((a, b) => a.changed - b.changed);
  console.log('cube-keeping, no twin split (fewest pieces changed first):', others.length);
  for (const h of others.slice(0, 15)) console.log(`${h.form} changed ${h.changed}  ${h.moves}`);
});
