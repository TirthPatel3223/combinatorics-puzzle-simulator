/** How broken up a WitEden 2x2 Megaminx is, kind by kind. */
import { type Model } from '../../src/assorted/model';
import { State } from '../../src/assorted/state';
import { type Vec3, dot, length, mat3Vec, sub } from '../../src/puzzle/vec';
export const KINDS = ['core', 'ring', 'edge', 'corner'] as const;
export const kindOf = (m: Model, i: number) => KINDS[m.pieces[i].sides.slice(0, 12).filter((s) => s === -1).length];
/** Pairs of pieces of one corner, edge or centre that touch, and neighbours of two kinds. */
export function pairs(m: Model): Record<string, [number, number][]> {
  const caps = m.pieces.map((p) => p.sides.slice(0, 12).map((s) => (s === -1 ? 1 : 0)).join('')), out: Record<string, [number, number][]> = {};
  const near = (a: Vec3, b: Vec3) => length(sub(a, b)), all: { d: number; k: string; i: number; j: number }[] = [];
  m.pieces.forEach((p, i) => m.pieces.forEach((q, j) => {
    if (j <= i) return;
    const [a, b] = [kindOf(m, i), kindOf(m, j)];
    const sameFace = p.faces.some((f) => q.faces.includes(f));
    if (a === b && a !== 'core' && caps[i] === caps[j]) all.push({ d: near(p.center, q.center), k: `${a} ${sameFace ? 'one side' : 'two sides'}`, i, j });
    else if (a === 'core' && b === 'core') all.push({ d: near(p.center, q.center), k: 'core', i, j });
    else if (a !== b && sameFace && a !== 'core' && b !== 'core') all.push({ d: near(p.center, q.center), k: [a, b].sort().join('-'), i, j });
  }));
  for (const k of new Set(all.map((x) => x.k))) { const own = all.filter((x) => x.k === k), least = Math.min(...own.map((x) => x.d)); out[k] = own.filter((x) => x.d < least + 1e-3).map((x) => [x.i, x.j]); }
  return out;
}
export const together = (st: State, p: Record<string, [number, number][]>) => Object.fromEntries(Object.entries(p).map(([k, l]) => [k, l.filter(([i, j]) => st.orientation(i) === st.orientation(j)).length / l.length]));
/** Of the pieces that show on a side: the share of its commonest colour, mean over the twelve places of the solid. */
export function purity(st: State): number {
  const m = st.model, body = m.spec.body.map((f) => (f.s.kind === 'plane' ? f.s.n : null)!), count = body.map(() => new Map<number, number>());
  m.pieces.forEach((p, i) => { const M = st.matrix(i); for (const s of p.spots) { const q = mat3Vec(M, s.p), f = body.reduce((b, n, k) => (dot(n, q) > dot(body[b], q) ? k : b), 0); count[f].set(s.color, (count[f].get(s.color) ?? 0) + 1); } });
  return count.reduce((sum, c) => sum + Math.max(...c.values()) / [...c.values()].reduce((a, b) => a + b, 0), 0) / 12;
}
