/**
 * More algorithms for the Crazy Chopper F1, aimed at the cut that part.gen.ts never kept open. Setup, one turn, setup undone ends in shape
 * if that turn takes the jumbled ball to itself. So every move of the setup is played with its images under the turn: `M` a half turn of an
 * edge or a face, or a quarter turn of a face with four of each. Finds are written at once.
 *   SECONDS=50 SEED=1 npx vite-node tools/cubeballs/mirror.gen.ts   -> fit-out/cubeballs/mirror-<seed>.txt
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { Model } from '../../src/assorted/model';
import { formatMove, nameTurn } from '../../src/assorted/notation';
import { halvesOf, kindsOf, seededRng, stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State, type Turn, invertTurn } from '../../src/assorted/state';
import { type Mat3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';

const seed = Number(env.SEED ?? 1);
const file = `fit-out/cubeballs/mirror-${seed}.txt`;
const model = new Model(specOf('verypuzzle-crazy-chopper-f1'));
const { grips } = model.spec;
const halves = halvesOf(model);
const kinds = kindsOf(model);
const rng = seededRng(seed);
mkdirSync('fit-out/cubeballs', { recursive: true });
writeFileSync(file, '');
const sorts = (st: State): string => {
  const n = new Map<string, number>();
  for (const [a, b] of halves) if (st.orientation(a) !== st.orientation(b)) { const k = [kinds[a], kinds[b]].sort((x, y) => x - y).join('-'); n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].sort().map(([k, v]) => `${k}:${v}`).join(' ');
};
const turnsOf = (st: State): Turn[] => st.free().flatMap((g) => ([1, -1] as const).flatMap((dir) => st.stops(g, dir).filter((s) => s.angle < Math.PI + 1e-6 && (dir > 0 || s.angle < Math.PI - 1e-6)).map((s) => s.turn)));
const image = (t: Turn, m: Mat3): Turn => ({
  grip: grips.findIndex((h) => dot(mat3Vec(m, grips[t.grip].axis), h.axis) > 0.9999), angle: t.angle, rotId: model.table.intern(mat3Mul(m, mat3Mul(model.table.get(t.rotId), mat3Transpose(m)))),
});
const seen = new Set<string>();

for (const [name, steps, copies, share] of [['F', 2, 2, 0.35], ['UF', 1, 2, 0.35], ['F', 1, 4, 0.3]] as const) {
  const end = Date.now() + 1000 * share * Number(env.SECONDS ?? 50);
  const g = model.gripNamed(name);
  const middle = State.solved(model).step(g, steps);
  const m = model.table.get(middle.rotId);
  const tally = { setups: 0, free: 0, shape: 0, found: 0 };
  /** A move with its images, one after the other; null if one is blocked. */
  const spread = (st: State, t: Turn): { st: State; played: Turn[] } | null => {
    if (t.grip === g) return null;
    const next = st.clone();
    const played: Turn[] = [];
    let now = t;
    for (let k = 0; k < copies; k++) {
      if (played.some((p) => p.grip === now.grip)) break;
      if (!next.apply(now)) return null;
      played.push(now);
      now = image(now, m);
    }
    return { st: next, played };
  };
  const attempt = (st: State, path: readonly Turn[]) => {
    tally.setups++;
    if (!st.canTurn(g)) return;
    tally.free++;
    const s = st.clone();
    s.apply(middle);
    if (![...path].reverse().every((t) => s.apply(invertTurn(model, t)))) return;
    if (!s.inShape()) return;
    tally.shape++;
    const parted = sorts(s);
    if (!parted) return;
    const names: string[] = [];
    const again = State.solved(model);
    for (const t of [...path, middle, ...[...path].reverse().map((q) => invertTurn(model, q))]) { names.push(formatMove(model, nameTurn(again, t))); again.apply(t); }
    if (seen.has(names.join(' '))) return;
    seen.add(names.join(' '));
    tally.found++;
    const still = stillest(s);
    const moved = model.pieces.flatMap((_, i) => (s.orientation(i) !== still ? [i] : []));
    appendFileSync(file, `${names.length}\t${moved.length}\t${[...new Set(kinds)].map((k) => moved.filter((i) => kinds[i] === k).length).join('/')}\t${names.join(' ')}\t${parted}\n`);
  };
  let level: { st: State; path: Turn[] }[] = [{ st: State.solved(model), path: [] }];
  for (let depth = 1; depth <= 3 && Date.now() < end; depth++) {
    const next: typeof level = [];
    for (let i = level.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [level[i], level[j]] = [level[j], level[i]]; }
    let done = 0;
    for (const { st, path } of level) {
      if (Date.now() > end) break;
      done++;
      for (const t of turnsOf(st)) {
        if (path.at(-1)?.grip === t.grip) continue;
        const s = spread(st, t);
        if (!s) continue;
        const all = [...path, ...s.played];
        attempt(s.st, all);
        if (depth < 3) next.push({ st: s.st, path: all });
      }
    }
    console.log(name, steps, 'depth', depth, `${done} of ${level.length}`, JSON.stringify(tally));
    level = next;
  }
}
