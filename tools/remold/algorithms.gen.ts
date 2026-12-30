/**
 * npx vite-node tools/remold/algorithms.gen.ts <id> [seconds] [setup turns]
 * Looks for algorithms that jumble a puzzle and bring it back into shape with pieces moved: some turns that set up, four turns
 * X Y X' Y' of two layers, and the setup undone. That works when the four turns lead back to the same shape, whichever of the like
 * pieces is where. Prints the shortest ones for every set of kinds of pieces they move (stickers/kind × how many).
 */
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import type { RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { formatTurn } from '../../src/remold/notation';
import { placesUnder } from '../../src/remold/recipes';
import { specOf } from '../../src/remold/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../src/remold/state';

const [, , id, seconds = '60', most = '2', part = '0/1'] = process.argv;
const [mine, of] = part.split('/').map(Number);
const own = specOf(id as RemoldId);
// Ghosts and mirrors: on the regular puzzle with the same mechanism.
const spec = own.twin?.() ?? own;
const model = new Model(spec);
const { grips } = spec;
const { group } = spec.recipe!;
const places = group.map((g) => placesUnder(model, g));
const n = model.pieces.length;
// Like pieces, and the rotations that take the first of its kind to each.
const first = model.pieces.map((_, i) => Math.min(...places.map((p) => p.indexOf(i))));
const homes: Mat3[][] = model.pieces.map((_, i) => group.filter((_, k) => places[k][first[i]] === i));
const known = new Map<string, number>();
/** A number for a kind of piece standing somewhere. */
const token = (kind: number, m: Mat3): number => {
  const key = `${kind} ${m.map((x) => Math.round(x * 300 + 0.137)).join()}`;
  let t = known.get(key);
  if (t === undefined) known.set(key, (t = Math.random() * 2 ** 40));
  return t;
};
const memo: Map<number, number>[] = model.pieces.map(() => new Map());
/** The same for equal shapes, whichever like piece is where. */
function shapeOf(s: State): number {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const o = s.orientation(i);
    let t = memo[i].get(o);
    if (t === undefined) memo[i].set(o, (t = homes[i].reduce((a, h) => a + token(first[i], mat3Mul(s.matrix(i), h)), 0)));
    sum += t;
  }
  return Math.round(sum);
}
const solved = State.solved(model);
const turnsOf = (s: State, g: number): Turn[] => {
  if (!s.canTurn(g)) return [];
  if (grips[g].degrees && !spec.jumbles) return Array.from({ length: stepsOf(grips[g]) - 1 }, (_, k): Turn => ({ grip: g, steps: 2 * (k + 1) > stepsOf(grips[g]) ? k + 1 - stepsOf(grips[g]) : k + 1 }));
  return ([1, -1] as const).flatMap((dir) => s.stops(g, dir).filter((x) => x.angle <= Math.PI + 1e-6).map((x) => x.turn));
};
const found = new Map<string, { text: string; n: number }[]>();
let [tried, hits] = [0, 0];
const end = performance.now() + Number(seconds) * 1000;
function record(seq: readonly Turn[]) {
  const st = State.solved(model);
  const names: string[] = [];
  for (const t of seq) {
    const dir = (t.angle ?? 0) > 0 ? 1 : -1;
    const turn = t.angle === undefined ? t : st.stops(t.grip, dir).find((x) => Math.abs(x.angle - Math.abs(t.angle!)) < 1e-4)?.turn;
    if (!turn || !st.apply(turn)) return;
    names.push(formatTurn(model, turn));
  }
  if (!st.inShape()) return;
  hits++;
  const moved = new Map<string, number>();
  model.pieces.forEach((p, i) => {
    const kind = `${p.sites.length}/${first[i]}`;
    if (st.orientation(i) && p.sites.length) moved.set(kind, (moved.get(kind) ?? 0) + 1);
  });
  const key = [...moved].sort().map(([k, c]) => `${k}×${c}`).join(' ');
  const list = found.get(key) ?? [];
  found.set(key, list);
  if (list.length < 3 || names.length < list[list.length - 1].n) list.push({ text: names.join(' '), n: names.length }), list.sort((a, b) => a.n - b.n).splice(3);
}
/** All commutators from a position. */
function cycles(setup: readonly Turn[], s: State) {
  const start = shapeOf(s);
  const free = grips.map((_, g) => turnsOf(s, g));
  for (let x = 0; x < grips.length; x++) for (const a of free[x]) {
    const s1 = s.clone();
    s1.apply(a);
    for (let y = 0; y < grips.length; y++) {
      if (y === x || !s1.canTurn(y)) continue;
      for (const b of free[y].length ? free[y] : turnsOf(s1, y)) {
        tried++;
        const s2 = s1.clone();
        s2.apply(b);
        if (!s2.apply(invertTurn(a)) || !s2.apply(invertTurn(b))) continue;
        if (s2.key() === s.key() || shapeOf(s2) !== start) continue;
        record([...setup, a, b, invertTurn(a), invertTurn(b), ...[...setup].reverse().map(invertTurn)]);
      }
    }
  }
}
let level: { turns: Turn[]; state: State }[] = [{ turns: [], state: solved }];
const seen = new Set<number>([shapeOf(solved)]);
for (let d = 0; d <= Number(most) && performance.now() < end; d++) {
  const next: typeof level = [];
  let k = 0;
  for (const { turns, state } of level) {
    if (performance.now() > end) break;
    if (k++ % of === mine) cycles(turns, state);
    if (d < Number(most)) for (let g = 0; g < grips.length; g++) {
      // The first turn is that of the first layer of its kind: the rest is the same, turned as a whole.
      if (!turns.length && grips.findIndex((x) => x.group === grips[g].group) !== g) continue;
      for (const t of turnsOf(state, g)) {
        const s = state.clone();
        s.apply(t);
        const shape = shapeOf(s);
        if (seen.has(shape)) continue;
        seen.add(shape);
        next.push({ turns: [...turns, t], state: s });
      }
    }
  }
  console.log(`setup of ${d}: ${k} of ${level.length} positions, ${tried} commutators, ${hits} algorithms`);
  level = next;
}
for (const [key, list] of [...found].sort((a, b) => a[1][0].n - b[1][0].n).slice(0, 40)) console.log(key.padEnd(40), list.map((x) => `${x.n}: ${x.text}`).join('  |  '));
