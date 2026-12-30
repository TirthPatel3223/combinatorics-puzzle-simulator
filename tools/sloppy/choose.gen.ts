/**
 * Which found sequences together carry every sticker of the Sloppy Cube wherever all of them can: the fewest turns first.
 * npx vite-node tools/sloppy/choose.gen.ts, after tools/assorted/search.gen.ts with ID=oskar-sloppy-3x3x3.
 */
import { readFileSync } from 'node:fs';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { kindsOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { type Vec3, length, mat3Transpose, mat3Vec, scale, sub } from '../../src/puzzle/vec';

const ID = 'oskar-sloppy-3x3x3';
const model = new Model(specOf(ID));
const { group, body } = model.spec;
const kinds = kindsOf(model);
/** A sticker: the middle of its piece's outside on one side of the cube. */
const stickers = model.pieces.flatMap((p, i) => p.faces.map((f) => {
  const own = p.spots.filter((s) => Math.abs((body[f].s as { n: Vec3 }).n.reduce((x, n, k) => x + n * s.p[k], 0) - 1) < 1e-6);
  return { i, at: scale(own.reduce<Vec3>((x, s) => [x[0] + s.p[0], x[1] + s.p[1], x[2] + s.p[2]], [0, 0, 0]), 1 / own.length) };
}));
const nearest = (p: Vec3) => stickers.reduce((b, s, k) => (length(sub(s.at, p)) < length(sub(stickers[b].at, p)) ? k : b), 0);
const rows = readFileSync(`fit-out/assorted/algs-${ID}.txt`, 'utf8').split('\n').slice(1).map((l) => l.split('\t'));
const moves = rows.map(([n, , , text]) => {
  const st = State.solved(model);
  for (const m of parseSequence(model, text)) st.apply(resolveMove(st, m)!, false);
  // Seen from the middles, which hold the mechanism: a turn of the whole cube is no change.
  const back = mat3Transpose(st.matrix(model.pieces.findIndex((q) => q.faces.length === 1)));
  return { n: Number(n), text, map: stickers.map((s) => nearest(mat3Vec(back, mat3Vec(st.matrix(s.i), s.at)))), fits: group.some((g) => g.every((x, k) => Math.abs(x - mat3Transpose(back)[k]) < 1e-6)) };
}).filter((m) => m.fits);
const placed = group.map((g) => stickers.map((s) => nearest(mat3Vec(g, s.at))));
function orbits(set: typeof moves): number[] {
  const up = stickers.map((_, i) => i);
  const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
  for (const m of set) for (const g of placed) m.map.forEach((to, from) => (up[root(g[from])] = root(g[to])));
  return stickers.map((_, i) => root(i));
}
const show = (set: typeof moves) => {
  const r = orbits(set);
  return [...new Set(kinds)].map((k) => { const own = stickers.flatMap((s, i) => (kinds[s.i] === k ? [r[i]] : [])); return `${model.pieces[kinds.indexOf(k)].faces.length} faces, ${own.length} stickers in ${[...new Set(own)].map((x) => own.filter((y) => y === x).length).join('+')}`; }).join(' | ');
};
const count = (set: typeof moves) => new Set(orbits(set)).size;
console.log('all', moves.length, '|', show(moves));
const chosen: typeof moves = [];
const goal = count(moves);
moves.sort((a, b) => a.n - b.n);
while (count(chosen) > goal) {
  const now = count(chosen);
  chosen.push(moves.map((m) => ({ m, gain: (now - count([...chosen, m])) / m.n })).reduce((a, b) => (b.gain > a.gain ? b : a)).m);
}
console.log('chosen', show(chosen));
for (const c of chosen) console.log(c.n, c.text);
